<script lang="ts">
	// ─── Sparkline — minimal inline chart, no axes/legend/tooltip chrome ─────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { lineSeries } from "./series/line.js";
	import { barSeries } from "./series/bar.js";
	import { sparkGaps, sparkStatus } from "../utils/spark.js";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import { chartTokens } from "./tokens.js";
	import type { SparklineTrend } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "data" | "variant" | "trend" | "color" | "height" | "class" | "minPoints" | "emptyLabel" | "loading" | "option" | "status" | "ghost" | "children"> {
		/** The values, left to right. A `null` (or `NaN`) is a gap: the line breaks there instead of joining its neighbours (#1462). */
		data: (number | null)[];
		variant?: "line" | "bar";
		trend?: SparklineTrend;
		color?: string;
		height?: string;
		class?: string;
		/**
		 * Fewer values than this is "no data yet" (#1079): a flat line in the same box instead of a
		 * line too short to read. Gaps (`null`) do not count; zeros do, and draw a flat line (#1796). Default 4.
		 */
		minPoints?: number;
		/** Caption under the placeholder ("Shows up after the first sale"), also its accessible name. */
		emptyLabel?: string;
		/** Data is on its way: a skeleton in the same box. */
		loading?: boolean;
	}

	let {
		data,
		variant = "line",
		trend,
		color,
		height = "48px",
		class: className = "",
		minPoints = 4,
		emptyLabel,
		loading = false,
		...rest
	}: Props = $props();
	const gaps = $derived(sparkGaps(data));
	const status = $derived(sparkStatus(gaps, minPoints, loading));
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();

	const option = $derived.by<EChartsOption>(() => {
		const t = chartTokens(scope.el);
		const resolvedColor =
			color ?? (trend === "up" ? t.success : trend === "down" ? t.error : t.textSecondary);

		const series =
			variant === "bar"
				? barSeries({
						data: gaps.values,
						itemStyle: { color: resolvedColor, borderRadius: [2, 2, 0, 0] },
						barMaxWidth: 6,
						animationDuration: 500,
					})
				: lineSeries({
						data: gaps.values,
						// A line breaks at a gap (`connectNulls` off); a value between two gaps is a dot.
						connectNulls: false,
						showSymbol: true,
						symbolSize: (_v: unknown, p: { dataIndex: number }) => (gaps.isolated[p.dataIndex] ? 5 : 0),
						itemStyle: { color: resolvedColor },
						lineStyle: { color: resolvedColor, width: 2 },
						areaStyle: { color: resolvedColor, opacity: 0.12 },
						animationDuration: 600,
					});

		return withChartTheme({
			// Sparklines: suppress all chrome; override withChartTheme cartesian defaults.
			// `containLabel` off: the theme's default keeps room for labels these hidden axes never draw.
			grid: { top: 4, right: 2, bottom: 4, left: 2, containLabel: false },
			xAxis: { type: "category", show: false, data: data.map((_, i) => i) },
			yAxis: { type: "value", show: false },
			tooltip: { show: false },
			legend: { show: false },
			series: [series],
		}, scope.el);
	});
</script>

<!-- Data as text once it has a name: an unnamed sparkline beside its own number is decoration. -->
<ChartCanvas readable={!!(rest.label ?? rest["aria-label"])} {...rest} {option} {height} class={className} {status} ghost="none" {emptyLabel} />
