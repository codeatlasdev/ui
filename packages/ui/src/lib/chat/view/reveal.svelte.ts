// Streamed text at an even pace. Reduced motion, Stop and the end of the run show everything at once.
import { untrack } from "svelte";
import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
import { nextShown } from "./pace.js";

/** 30 repaints a second at most. */
const FRAME = 33;

/** Call at component init. */
export function useReveal(text: () => string, live: () => boolean) {
	let shown = $state(untrack(() => (live() ? 0 : Number.POSITIVE_INFINITY)));
	const paced = $derived(live() && !reducedMotion.value);
	$effect(() => {
		if (!paced) {
			shown = Number.POSITIVE_INFINITY;
			return;
		}
		// A part that was already whole (a version switched back) stays whole.
		if (untrack(() => shown) === Number.POSITIVE_INFINITY) shown = untrack(text).length;
		let last = performance.now();
		const timer = setInterval(() => {
			const now = performance.now();
			shown = nextShown(text(), shown, (now - last) / 1000);
			last = now;
		}, FRAME);
		return () => clearInterval(timer);
	});
	return {
		get text() {
			const full = text();
			return shown >= full.length ? full : full.slice(0, shown);
		},
	};
}
