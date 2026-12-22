import { untrack } from "svelte";
import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
import { type CountFormat, countTo, decimalsOf, formatCount } from "../../utils/count.js";
import { formatCompact, glued } from "./stat-format.js";

const DURATION = 350;

interface Options {
	value: string | number | null;
	format: CountFormat | undefined;
	currency: string | undefined;
	animate: boolean;
	compact: boolean;
	noData: string;
	locale: string;
}

/** The text of a `Stat` value: written in the app's locale, counting to a new number, with its short form. */
export function statValue(options: () => Options) {
	const target = $derived.by(() => {
		const { value } = options();
		return typeof value === "number" ? value : null;
	});
	const decimals = $derived(target === null ? 0 : decimalsOf(target));
	const write = (n: number, exact: boolean) => {
		const { locale, format, currency } = options();
		return glued(formatCount(n, locale, format, currency, decimals, exact));
	};
	const shorten = (n: number) => {
		const { locale, format, currency } = options();
		return glued(formatCompact(n, locale, format, currency));
	};
	const shown = $derived.by(() => {
		const { value, noData } = options();
		if (value === null) return noData;
		return typeof value === "string" ? glued(value) : write(value, true);
	});
	// A number that is already short keeps one form, also while it counts.
	const shortens = $derived(
		options().compact && target !== null && shorten(target).length < shown.length
	);

	// Counting: `tween` holds the number on screen while a change animates, null the rest of the time.
	let tween = $state<number | null>(null);
	let last: number | null = null;
	$effect(() => reducedMotion.init());
	$effect(() => {
		const to = target;
		const from = untrack(() => tween) ?? last;
		last = to;
		const skip = !untrack(() => options().animate) || reducedMotion.value;
		if (to === null || from === null || from === to || skip) {
			tween = null;
			return;
		}
		return countTo(
			from,
			to,
			DURATION,
			(n) => (tween = n),
			() => (tween = null)
		);
	});

	return {
		/** The settled value, complete. */
		get shown() {
			return shown;
		},
		/** The number on screen while a change counts, else null. */
		get counting() {
			return tween === null ? null : write(tween, false);
		},
		/** The short form of what is on screen, or null when there is none. */
		get short() {
			return shortens ? shorten(tween ?? (target as number)) : null;
		},
	};
}
