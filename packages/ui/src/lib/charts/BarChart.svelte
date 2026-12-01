<script lang="ts">
	// ─── BarChart — pass data, get a themed chart ────────────────────────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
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
		/** No data yet (#1079): a dashed placeholder in the same box. A chart with no points at all is empty without it; a series of zeros is data. */
		empty?: boolean;
		/** Caption under the placeholder ("Shows up after the first sale"), also its accessible name. */
		emptyLabel?: string;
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
	const status = $derived(
		loading ? "loading" : empty || series.every((s) => !s.data.length) ? "empty" : "ready"
	);
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();
	const tick = $derived(axisFormatter ?? valueFormatter);

	const option = $derived<EChartsOption>(
		withChartTheme({
			xAxis: horizontal
				? { type: "value", axisLabel: tick ? { formatter: (v: number) => tick(v) } : undefined }
				: { type: "category", data: categories },
			yAxis: horizontal
				? { type: "category", data: categories, inverse: true }
				: { type: "value", axisLabel: tick ? { formatter: (v: number) => tick(v) } : undefined },
			tooltip: valueFormatter ? { valueFormatter: (v) => valueFormatter(v as number) } : undefined,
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
