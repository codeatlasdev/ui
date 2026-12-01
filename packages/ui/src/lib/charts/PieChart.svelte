<script lang="ts">
	// ─── PieChart — pass slices, get a themed donut/pie/rose ─────────────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { pieSeries } from "./series/pie.js";
	import { withChartTheme } from "./theme.js";
	import { chartTokens, useChartScope } from "./tokens.js";
	import type { ChartSlice } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "option" | "height" | "class" | "children" | "overlay" | "gradientSeries"> {
		data: ChartSlice[];
		/** Renders as a donut (ring) instead of a solid pie. */
		donut?: boolean;
		/** Nightingale rose — slice radius scales with value. */
		rose?: boolean;
		/** Overlay text centered in a donut (e.g. a KPI total). Requires `donut`. */
		centerLabel?: { value: string; label: string };
		height?: string;
		class?: string;
	}

	let { data, donut = false, rose = false, centerLabel, height = "300px", class: className = "", ...rest }: Props = $props();
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();

	const option = $derived<EChartsOption>(
		withChartTheme({
			tooltip: { trigger: "item", formatter: "{b}: <b>{d}%</b>" },
			legend: { bottom: "2%", left: "center", orient: "horizontal" },
			series: [
				pieSeries({
					radius: rose ? ["20%", "70%"] : donut ? ["42%", "68%"] : ["0%", "68%"],
					center: ["50%", "46%"],
					roseType: rose ? "radius" : undefined,
					label: rose ? { show: true, fontSize: 11 } : { show: false },
					data,
				}, chartTokens(scope.el)),
			],
		}, scope.el),
	);
</script>

{#if centerLabel}
{#snippet kpiOverlay()}
<div class="ca-pie-center">
	<span class="ca-pie-center__value">{centerLabel.value}</span>
	<span class="ca-pie-center__label">{centerLabel.label}</span>
</div>
{/snippet}
<ChartCanvas {...rest} {option} {height} class={className} overlay={kpiOverlay} />
{:else}
<ChartCanvas {...rest} {option} {height} class={className} />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	.ca-pie-center {
  		display: flex;
  		flex-direction: column;
  		align-items: center;
  		gap: var(--ca-space-0-5);
  		pointer-events: none;
  		transform: translateY(-8%);
  	}
  	.ca-pie-center__value {
  		font-size: var(--ca-font-size-h3);
  		font-weight: var(--ca-font-weight-bold);
  		line-height: 1.1;
  		color: var(--ca-text-primary);
  		font-family: var(--ca-font-sans);
  		/* A count that changes keeps its width, like every other number (.ca-text-num) (#997). */
  		font-variant-numeric: tabular-nums;
  	}
  	.ca-pie-center__label {
  		font-size: var(--ca-font-size-caption);
  		color: var(--ca-text-hint);
  		font-family: var(--ca-font-sans);
  		letter-spacing: var(--ca-label-tracking);
  	}
}
</style>
