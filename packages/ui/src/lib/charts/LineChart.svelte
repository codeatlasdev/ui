<script lang="ts">
	// ─── LineChart — pass data, get a themed chart ───────────────────────────────
	// No style/color/font props on purpose: the design system owns presentation.
	// Escape hatch: `option` merges raw ECharts overrides last, for the rare case
	// this component's surface doesn't cover.
	import type { ComponentProps, Snippet } from "svelte";
	import type { EChartsOption } from "echarts";
	import { useLocale } from "../i18n/state.svelte.js";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartStatus, valueFormatting } from "./option.js";
	import { lineSeries } from "./series/line.js";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import type { ChartSeries } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "categories" | "valueFormatter" | "axisFormatter" | "area" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "gradientSeries" | "status" | "ghost" | "children"> {
		/** One or more named series sharing the same category axis. */
		series: ChartSeries[];
		/** X-axis labels, one per data point. */
		categories: string[];
		/** Formats y-axis ticks and tooltip values, e.g. `(v) => \`$${v}k\`` */
		valueFormatter?: (value: number) => string;
		/** Formats y-axis (value-axis) ticks only; `valueFormatter` keeps the tooltip. Use `moneyAxis()` for amounts in cents: short ticks on the axis, the exact value in the tooltip. */
		axisFormatter?: (value: number) => string;
		/** Fills the area under each line with a gradient down to transparent. */
		area?: boolean;
		height?: string;
		class?: string;
		/** No data yet (#1079): a baseline and a line of text in the same box (`emptyState` puts your own there). A chart with no points at all is empty without it; a series of zeros is data. */
		empty?: boolean;
		/** Caption under the placeholder ("Shows up after the first sale"), also its accessible name. */
		emptyLabel?: string;
		/** Your own content for the empty chart, in its box: an `EmptyState` with the next step. */
		emptyState?: Snippet;
		/** Data is on its way: a skeleton in the same box. */
		loading?: boolean;
	}

	let { series, categories, valueFormatter, axisFormatter, area = false, height = "320px", class: className = "", empty = false, emptyLabel, loading = false, ...rest }: Props = $props();
	const status = $derived(chartStatus(loading, empty, series.some((s) => s.data.length > 0)));
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();
	const fmt = $derived(valueFormatting(useLocale(), valueFormatter, axisFormatter));

	const option = $derived<EChartsOption>(
		withChartTheme({
			xAxis: { type: "category", data: categories, boundaryGap: area },
			yAxis: { type: "value", axisLabel: fmt.axisLabel },
			tooltip: fmt.tooltip,
			series: series.map((s) =>
				lineSeries({
					name: s.name,
					data: s.data,
					...(s.color ? { color: s.color, lineStyle: { color: s.color }, itemStyle: { color: s.color } } : {}),
					...(area ? { areaStyle: {} } : {}),
				}),
			),
		}, scope.el),
	);

	const gradientSeries = $derived(area ? series.map((_, i) => i) : []);
</script>

<ChartCanvas {...rest} {option} {height} class={className} {gradientSeries} {status} ghost="line" {emptyLabel} />
