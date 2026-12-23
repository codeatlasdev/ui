<!-- Sixteen weeks to race day as a skyline; choose a week to read it. -->
<script lang="ts">
	import { IconButton } from "@codeatlasdev/ui";
	import { ChevronLeft, ChevronRight } from "@lucide/svelte";
	import { daysToRace, plan, thisWeek, type PlanWeek } from "./data";

	let n = $state(thisWeek);
	const chosen = $derived(plan[n - 1] as PlanWeek);
	const x = (i: number) => 4 + i * 25;
	const y = (km: number) => 110 - km * 2.2;
</script>

<section aria-labelledby="stride-plan">
	<h2 id="stride-plan"><strong>{daysToRace}</strong> days to the Riverside Half</h2>
	<svg viewBox="0 0 400 128" aria-hidden="true">
		{#each plan as w, i (w.n)}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<g onclick={() => (n = w.n)} class={{ past: w.n < thisWeek, now: w.n === thisWeek, chosen: w.n === n }}>
				<rect class="hit" x={x(i) - 2} y="0" width="25" height="128" />
				<rect class="week" x={x(i)} y={y(w.km)} width="19" height={110 - y(w.km)} rx="6" />
				{#if w.n === n}<circle cx={x(i) + 9.5} cy="120" r="4" />{/if}
			</g>
		{/each}
		<path class="flag" d="M389 {y(29) - 4} V4 h-18 l5 6 -5 6 h18" />
	</svg>
	<div class="detail">
		<IconButton variant="outlined" tone="neutral" aria-label="Previous week" disabled={n === 1} onclick={() => n--}>
			<ChevronLeft />
		</IconButton>
		<div aria-live="polite">
			<h3>Week {chosen.n}{chosen.n === thisWeek ? ", this week" : ""}</h3>
			<p>From {chosen.starts} · {chosen.km} km · {chosen.n === 16 ? "race" : "long run"} {chosen.long} km</p>
			<p>{chosen.focus}</p>
		</div>
		<IconButton variant="outlined" tone="neutral" aria-label="Next week" disabled={n === plan.length} onclick={() => n++}>
			<ChevronRight />
		</IconButton>
	</div>
</section>

<style>
	h2,
	h3,
	p {
		margin: 0;
	}
	h2 {
		font-size: var(--ca-font-size-h3);
	}
	h2 strong {
		color: var(--ca-brand-text);
		font-variant-numeric: tabular-nums;
	}
	svg {
		width: 100%;
		height: auto;
		margin-block: var(--ca-space-4);
	}
	g {
		cursor: pointer;
	}
	.hit {
		fill: transparent;
	}
	.week {
		fill: var(--ca-outline-default);
	}
	.past .week {
		fill: var(--ca-text-hint);
	}
	.now .week,
	circle {
		fill: var(--ca-brand-main);
	}
	.chosen .week {
		stroke: var(--ca-text-primary);
		stroke-width: 2.5;
	}
	.flag {
		fill: var(--ca-brand-main);
		stroke: var(--ca-text-primary);
		stroke-width: 2;
		stroke-linejoin: round;
	}
	.detail {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		text-align: center;
	}
	.detail div {
		flex: 1;
	}
	h3 {
		font-size: var(--ca-font-size-h5);
	}
	p {
		color: var(--ca-text-secondary);
	}
</style>
