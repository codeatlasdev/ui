<script lang="ts">
	import { onDestroy, type Snippet, untrack } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import { countdownRing } from "../../i18n/groups/countdownRing.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import { announce } from "../../utils/announce.js";

	/**
	 * CountdownRing: a ring that empties over a deadline, with the time left as m:ss in the middle.
	 *
	 * It is a `role="timer"` (no live region, so a screen reader is not read every second). It speaks
	 * through `announce()` instead: once when the time left reaches each `announceAt` threshold (10 s by
	 * default) and once when it runs out. A threshold the ring starts below stays silent. The clock reads
	 * the real time every 250 ms, so a throttled background tab catches up instead of running late.
	 * `onexpire` runs exactly once per run; a new `seconds` starts a new run.
	 *
	 *   <CountdownRing seconds={120} onexpire={() => (code = null)} />
	 *   <CountdownRing seconds={87} max={120} />   joined 33 s in: the ring starts at 72 %
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children"> {
		/** Seconds left now. Changing it starts a new run. */
		seconds: number;
		/** The span the full ring stands for. Default `seconds`. */
		max?: number;
		/** Runs once when the time is up. */
		onexpire?: () => void;
		/** Seconds-left thresholds that are announced, once each. Default `[10]`; the smallest is also when the ring turns urgent. */
		announceAt?: number[];
		/** Accessible name of the timer. Default "Time left". */
		label?: string;
		/** Diameter in px. Default 56. */
		size?: number;
		/** Writes the time in the middle from the whole seconds left (`(s) => `${s}s``). Default `m:ss`. */
		format?: (secondsLeft: number) => string;
		/** What the ring shows once expired, instead of "Expired". */
		expired?: Snippet;
		class?: string;
	}

	let {
		seconds,
		max,
		onexpire,
		announceAt = [10],
		label,
		size = 56,
		format,
		expired: expiredContent,
		class: className = "",
		...rest
	}: Props = $props();

	const t = useMessages(countdownRing);
	const TICK = 250;

	/** Milliseconds left, `null` until the first run starts (server render, first paint). */
	let left = $state<number | null>(null);
	const ms = $derived(left ?? Math.max(0, seconds) * 1000);
	const done = $derived(ms <= 0);
	const span = $derived(Math.max(1, max ?? seconds) * 1000);
	const fraction = $derived(Math.min(1, ms / span));
	const urgent = $derived(!done && ms <= Math.max(0, ...announceAt) * 1000);
	const shown = $derived.by(() => {
		const s = Math.ceil(ms / 1000);
		return format ? format(s) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
	});

	let timer: ReturnType<typeof setInterval> | undefined;
	const stop = () => clearInterval(timer);

	$effect(() => {
		const run = seconds;
		return untrack(() => {
			const end = Date.now() + Math.max(0, run) * 1000;
			const pending = [...announceAt].sort((a, b) => b - a).filter((at) => run > at);
			left = Math.max(0, run) * 1000;
			const finish = () => {
				stop();
				announce(t().countdownRing.expiredAnnouncement);
				onexpire?.();
			};
			if (left <= 0) {
				finish();
				return stop;
			}
			timer = setInterval(() => {
				left = Math.max(0, end - Date.now());
				while (pending.length && left <= pending[0] * 1000)
					announce(t().countdownRing.remaining(pending.shift() as number));
				if (left <= 0) finish();
			}, TICK);
			return stop;
		});
	});
	onDestroy(stop);
</script>

<div
	{...rest}
	class="ca-countdown {className}"
	role="timer"
	aria-label={label ?? t().countdownRing.label}
	data-state={done ? "expired" : "running"}
	data-urgent={urgent ? "" : undefined}
	style:--ca-cd-size="{size}px"
	style:--ca-cd-fraction={fraction.toFixed(4)}
>
	<svg class="ca-countdown__svg" viewBox="0 0 36 36" aria-hidden="true">
		<circle class="ca-countdown__track" cx="18" cy="18" r="16" />
		<circle class="ca-countdown__arc" cx="18" cy="18" r="16" pathLength="1" />
	</svg>
	<span class="ca-countdown__text">
		{#if done}
			{#if expiredContent}{@render expiredContent()}{:else}{t().countdownRing.expired}{/if}
		{:else}
			{shown}
		{/if}
	</span>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-countdown) {
		position: relative;
		display: inline-grid;
		place-items: center;
		inline-size: var(--ca-cd-size, 56px);
		block-size: var(--ca-cd-size, 56px);
		flex-shrink: 0;
		--ca-cd-color: var(--ca-brand-text);
	}
	:global(.ca-countdown[data-urgent]) { --ca-cd-color: var(--ca-semantic-error-fg, var(--ca-semantic-error)); }
	:global(.ca-countdown__svg) {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		transform: rotate(-90deg);
		fill: none;
		stroke-width: 3;
	}
	:global(.ca-countdown__track) { stroke: var(--ca-outline-subtle); }
	:global(.ca-countdown__arc) {
		stroke: var(--ca-cd-color);
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: calc(1 - var(--ca-cd-fraction, 1));
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(.ca-countdown__arc) { transition: stroke-dashoffset calc(var(--ca-countdown-arc-duration, 250ms) * var(--ca-paint-scale, 1)) linear, stroke calc(var(--ca-countdown-arc-color-duration, 150ms) * var(--ca-paint-scale, 1)) linear; }
	}
	:global(.ca-countdown__text) {
		position: relative;
		max-inline-size: 80%;
		text-align: center;
		color: var(--ca-text-primary);
		font-size: calc(var(--ca-cd-size, 56px) * 0.26);
		font-variant-numeric: tabular-nums;
		font-weight: var(--ca-font-weight-semibold);
		line-height: var(--ca-countdown-text-leading, 1.1);
		overflow-wrap: anywhere;
	}
	:global(.ca-countdown[data-state="expired"] .ca-countdown__text) {
		font-size: calc(var(--ca-cd-size, 56px) * 0.18);
		color: var(--ca-text-secondary);
	}
	@media (forced-colors: active) {
		:global(.ca-countdown__track) { stroke: GrayText; }
		:global(.ca-countdown__arc) { stroke: Highlight; }
	}
}
</style>
