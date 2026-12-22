<script lang="ts">
	// ─── BarChart — pass data, get a themed chart ────────────────────────────────
	import type { ComponentProps, Snippet } from "svelte";
	import type { EChartsOption } from "echarts";
	import { useLocale } from "../i18n/state.svelte.js";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartStatus, valueFormatting } from "./option.js";
	import { barSeries } from "./series/bar.js";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import type { ChartSeries } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "categories" | "valueFormatter" | "axisFormatter" | "horizontal" | "stacked" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "status" | "ghost" | "children"> {
		series: ChartSeries[];
		categories: string[];
		valueFormatter?: (value: number) => string;
		/** Formats y-axis (value-axis) ticks only; `valueFormatter` keeps the tooltip. Use `moneyAxis()` for amounts in cents: short ticks on the axis, the exact value in the tooltip. */
		axisFormatter?: (value: number) => string;
		/** Render bars horizontally instead of vertically. */
		horizontal?: boolean;
		/** Stack all series into one column per category. */
		stacked?: boolean;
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

	let {
		series,
		categories,
		valueFormatter,
		axisFormatter,
		horizontal = false,
		stacked = false,
		height = "320px",
		class: className = "",
		empty = false,
		emptyLabel,
		loading = false,
		...rest
	}: Props = $props();
	const status = $derived(chartStatus(loading, empty, series.some((s) => s.data.length > 0)));
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();
	const fmt = $derived(valueFormatting(useLocale(), valueFormatter, axisFormatter));

	const option = $derived<EChartsOption>(
		withChartTheme({
			xAxis: horizontal
				? { type: "value", axisLabel: fmt.axisLabel }
				: { type: "category", data: categories },
			yAxis: horizontal
				? { type: "category", data: categories, inverse: true }
				: { type: "value", axisLabel: fmt.axisLabel },
			tooltip: fmt.tooltip,
			series: series.map((s) =>
				barSeries({
					name: s.name,
					data: s.data,
					...(stacked ? { stack: "total" } : {}),
					...(s.color ? { itemStyle: { color: s.color, borderRadius: [6, 6, 0, 0] } } : {}),
				}),
			),
		}, scope.el),
	);
</script>

<ChartCanvas {...rest} {option} {height} class={className} {status} ghost="bar" {emptyLabel} />
