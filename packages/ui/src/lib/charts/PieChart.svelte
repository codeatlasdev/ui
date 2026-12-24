<script lang="ts">
	// ─── PieChart — pass slices, get a themed donut/pie/rose ─────────────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import { useLocale } from "../i18n/state.svelte.js";
	import { formatPercent, numberWriter } from "../utils/format.js";
	import { useCardDrawsLegend } from "./card-legend.js";
	import ChartCanvas from "./ChartCanvas.svelte";
	import PieLegend from "./PieLegend.svelte";
	import { pieSeries } from "./series/pie.js";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import { tooltipText } from "./tooltip.js";
	import type { ChartSelection, ChartSlice } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "option" | "readable" | "height" | "class" | "children" | "overlay" | "footer" | "onhover" | "onselect" | "picks" | "ondatum" | "gradientSeries"> {
		/** Names the picture for assistive technology, which reads its data as a table. */
		label?: string;
		data: ChartSlice[];
		/** Renders as a donut (ring) instead of a solid pie. Its centre reads the slice under the pointer. */
		donut?: boolean;
		/** Nightingale rose — slice radius scales with value. */
		rose?: boolean;
		/** Overlay text centered in a donut (e.g. a KPI total). Requires `donut`. */
		centerLabel?: { value: string; label: string };
		/** How a slice's value is written on hover, beside its share. Default: the locale's number format. */
		valueFormatter?: (value: number) => string;
		/** The list of slices with their shares under the chart. A `ChartCard` that draws its own legend replaces it. */
		legend?: boolean;
		/** A click on a slice, or its button from the keyboard. */
		onselect?: (selection: ChartSelection) => void;
		height?: string;
		class?: string;
	}

	let { data, donut = false, rose = false, centerLabel, valueFormatter, legend = true, onselect, height = "300px", class: className = "", ...rest }: Props = $props();
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();
	const locale = useLocale();
	const cardLegend = useCardDrawsLegend();
	const write = $derived(valueFormatter ?? numberWriter(locale));

	const total = $derived(data.reduce((sum, d) => sum + Math.max(0, d.value), 0));
	const share = (value: number) => formatPercent(total ? Math.max(0, value) / total : 0, { locale: locale() });
	let hovered = $state<number | null>(null);
	const slice = $derived(donut && hovered !== null ? data[hovered] : undefined);
	const centre = $derived.by(() => {
		if (!slice) return donut ? centerLabel : undefined;
		if (!valueFormatter) return { value: share(slice.value), label: slice.name };
		return { value: write(slice.value), label: `${slice.name} · ${share(slice.value)}` };
	});

	const option = $derived<EChartsOption>(
		withChartTheme({
			// A donut has a place for the slice under the pointer: a box there covered the total (#2406).
			tooltip: donut
				? { trigger: "item", show: false, valueFormatter: (v: unknown) => write(v as number) }
				: {
						trigger: "item",
						valueFormatter: (v: unknown) => write(v as number),
						formatter: (p: any) => tooltipText(p.name, [`${write(p.value)} · ${share(p.value)}`]),
					},
			legend: { show: false },
			series: [
				pieSeries({
					radius: rose ? ["16%", "90%"] : donut ? ["60%", "90%"] : ["0%", "90%"],
					roseType: rose ? "radius" : undefined,
					// One slice is a whole circle: no gap to draw.
					padAngle: data.filter((d) => d.value > 0).length > 1 ? (donut ? 2 : 1) : 0,
					data: data.map((d) => (d.color ? { ...d, itemStyle: { color: d.color } } : d)),
				}),
			],
		}, scope.el),
	);
	const picks = $derived(
		onselect &&
			data.map((d, index) => ({ label: `${d.name}: ${write(d.value)} · ${share(d.value)}`, select: () => onselect({ index }) }))
	);
	const ondatum = $derived(onselect && ((index: number) => onselect({ index })));
</script>

{#snippet middle()}
	{#if centre}
		<div class="ca-x-pie-hole">
			<div class="ca-pie-center">
				<span class="ca-pie-center__value">{centre.value}</span>
				<span class="ca-pie-center__label">{centre.label}</span>
			</div>
		</div>
	{/if}
{/snippet}
{#snippet list()}<PieLegend items={data.map((d) => ({ name: d.name, share: share(d.value), color: d.color }))} />{/snippet}
<ChartCanvas readable status={data.length ? "ready" : "empty"} {...rest} {picks} {ondatum} {option} {height} class={className} overlay={donut && data.length ? middle : undefined} footer={legend && data.length && !cardLegend() ? list : undefined} onhover={(i) => (hovered = i)} />

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	/* The text is measured against the hole (60% of the smaller side), whatever the chart's height is. */
  	.ca-x-pie-hole {
  		display: grid;
  		place-items: center;
  		inline-size: 100%;
  		block-size: 100%;
  		container-type: size;
  	}
  	.ca-pie-center {
  		display: flex;
  		flex-direction: column;
  		align-items: center;
  		gap: var(--ca-space-0-5);
  		max-inline-size: 46cqmin;
  		text-align: center;
  		overflow-wrap: break-word;
  		pointer-events: none;
  	}
  	.ca-pie-center__value {
  		font-size: min(var(--ca-font-size-h3), 14cqmin);
  		font-weight: var(--ca-font-weight-bold);
  		line-height: var(--ca-pie-center-value-leading, 1.1);
  		color: var(--ca-text-primary);
  		font-family: var(--ca-font-sans);
  		/* A count that changes keeps its width, like every other number (.ca-text-num) (#997). */
  		font-variant-numeric: tabular-nums;
  	}
  	.ca-pie-center__label {
  		/* It follows the hole down, as the value does: large text in a small ring broke at every letter. */
  		font-size: min(var(--ca-font-size-caption), 10cqmin);
  		line-height: var(--ca-pie-center-label-leading, 1.3);
  		color: var(--ca-text-secondary);
  		font-family: var(--ca-font-sans);
  	}
}
</style>
