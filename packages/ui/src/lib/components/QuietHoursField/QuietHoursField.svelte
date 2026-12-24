<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { Time } from "@internationalized/date";
	import { untrack } from "svelte";
	import { notificationPrefs } from "../../i18n/groups/notificationPrefs.js";
	import { useLocale, useMessages } from "../../i18n/state.svelte.js";
	import { type QuietHours, quietHours } from "../../utils/quiet-hours.js";
	import TimeField from "../Date/TimeField.svelte";
	import Switch from "../Switch/Switch.svelte";

	/**
	 * QuietHoursField: a switch and two times, "From 22:00 Until 07:00". A range whose end is earlier than
	 * its start crosses midnight and is saved as such (`crossesMidnight`); the same time twice is refused.
	 *
	 * `value` is what you hold (the server's answer included): a new one updates the field the user is not
	 * typing in, never the one with focus, so an edit in progress is not erased when a save comes back.
	 *
	 *   <QuietHoursField value={prefs.quiet} onchange={(range) => save({ quiet: range })} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "onchange" | "class"> {
		/** The range, or `null` for off. */
		value?: QuietHours | null;
		/** A valid range, or `null` when the switch is turned off. Not called for an empty range. */
		onchange?: (value: QuietHours | null) => void;
		/** Label of the switch. Default "Quiet hours". */
		label?: string;
		class?: string;
	}

	let { value = null, onchange, label, class: className = "", ...rest }: Props = $props();
	const t = useMessages(notificationPrefs);
	const locale = useLocale();

	const toTime = (clock: string) => new Time(Number(clock.slice(0, 2)), Number(clock.slice(3)));
	const clock = (time: Time) =>
		`${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;

	let enabled = $state(untrack(() => value != null));
	let start = $state<Time | undefined>(untrack(() => toTime(value?.start ?? "22:00")));
	let end = $state<Time | undefined>(untrack(() => toTime(value?.end ?? "07:00")));
	// Plain object on purpose: the effect below must not re-run when focus moves.
	const focus = { start: false, end: false };

	$effect(() => {
		const next = value;
		untrack(() => {
			enabled = next != null;
			if (!next) return;
			if (!focus.start) start = toTime(next.start);
			if (!focus.end) end = toTime(next.end);
		});
	});

	const range = $derived(start && end ? quietHours(clock(start), clock(end)) : null);
	const empty = $derived(!!start && !!end && clock(start) === clock(end));

	function commit(): void {
		if (enabled && range) onchange?.(range);
	}

	function toggle(checked: boolean): void {
		enabled = checked;
		if (!checked) onchange?.(null);
		else commit();
	}
</script>

<div {...rest} class="ca-quiet-hours {className}">
	<Switch checked={enabled} label={label ?? t().notificationPrefs.quietHours} onchange={toggle} />
	<p class="ca-quiet-hours__hint">{t().notificationPrefs.quietHoursHint}</p>
	<div class="ca-quiet-hours__fields">
		<div class="ca-quiet-hours__field" onfocusin={() => (focus.start = true)} onfocusout={() => (focus.start = false)}>
			<TimeField
				label={t().notificationPrefs.from}
				bind:value={start}
				onchange={commit}
				disabled={!enabled}
				hourCycle={24}
				locale={locale()}
			/>
		</div>
		<div class="ca-quiet-hours__field" onfocusin={() => (focus.end = true)} onfocusout={() => (focus.end = false)}>
			<TimeField
				label={t().notificationPrefs.until}
				bind:value={end}
				onchange={commit}
				disabled={!enabled}
				hourCycle={24}
				locale={locale()}
				error={enabled && empty ? t().notificationPrefs.mustDiffer : undefined}
			/>
		</div>
	</div>
	{#if enabled && range?.crossesMidnight}
		<p class="ca-quiet-hours__next">{t().notificationPrefs.nextDay}</p>
	{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-quiet-hours {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
	}
	.ca-quiet-hours__hint,
	.ca-quiet-hours__next {
		margin: 0;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-quiet-hours__fields {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-4);
	}
	.ca-quiet-hours__field {
		flex: 1 1 var(--ca-quiet-hours-field-basis, 10rem);
		min-inline-size: 0;
	}
}
</style>
