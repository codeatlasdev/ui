<script lang="ts">
	// ─── PieLegend — internal: every slice with its share, under the pie ─────────
	// Text, not a filter: hiding a slice would change every share and contradict the total in the centre.
	import { charts } from "../i18n/groups/charts.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import { useLegendDots } from "./legend-dots.svelte.js";

	interface Props {
		items: { name: string; share: string; color?: string }[];
	}
	let { items }: Props = $props();
	const msg = useMessages(charts);
	const dots = useLegendDots(() => items);
</script>

<ul class="ca-x-pie-legend" aria-label={msg().charts.legend}>
	{#each items as item, i (i)}
		<li>
			<span class="ca-x-pie-legend__dot" style:--ca-x-dot={dots()[i]} aria-hidden="true"></span>
			{item.name}
			<span class="ca-x-pie-legend__share">{item.share}</span>
		</li>
	{/each}
</ul>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-x-pie-legend {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--ca-space-1) var(--ca-space-4);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-x-pie-legend li {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-1-5);
	}
	.ca-x-pie-legend__dot {
		inline-size: var(--ca-space-2);
		block-size: var(--ca-space-2);
		border-radius: 50%;
		flex-shrink: 0;
		background: var(--ca-x-dot, var(--ca-chart-accent, var(--ca-brand-text)));
	}
	.ca-x-pie-legend__share {
		color: var(--ca-text-primary);
		font-variant-numeric: tabular-nums;
	}
	@media (forced-colors: active) {
		.ca-x-pie-legend__dot { forced-color-adjust: none; }
	}
}
</style>
