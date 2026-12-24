<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { charts } from '../i18n/groups/charts.js';
  import { useLocale, useMessages } from '../i18n/state.svelte.js';
  import { numberWriter } from '../utils/format.js';
	// ─── HeatmapChart — calendar or matrix heatmap ───────────────────────────────
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import { canvasColor, chartPalette, withAlpha } from "./palette.js";
	import { chartTokens } from "./tokens.js";
	import { tooltipText } from "./tooltip.js";
	import type { CalendarHeatmapPoint, MatrixHeatmapPoint } from "./types.js";
  const msg = useMessages(charts);

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, 'variant' | 'data' | 'range' | 'matrixData' | 'xCategories' | 'yCategories' | 'bands' | 'legend' | 'emptyColor' | 'color' | 'max' | 'tooltipFormatter' | 'height' | 'class' | 'option' | 'children'> {
		variant: "calendar" | "matrix";
		// calendar
		data?: CalendarHeatmapPoint[];
		range?: [string, string];
		// matrix
		matrixData?: MatrixHeatmapPoint[];
		xCategories?: string[];
		yCategories?: string[];
		/** matrix: the alternating axis bands behind the cells. Off: in dark mode they showed through empty cells as a
		 * checkerboard that read like data (#1061). */
		bands?: boolean;
		/** matrix: the `visualMap` scale under the chart (static, not draggable). `false` hides it; colours still map. */
		legend?: boolean;
		/** Fill of a cell at 0, the start of the ramp. Default: the theme's `--ca-surface-sunken`. */
		emptyColor?: string;
		// shared
		color?: string;
		max?: number;
		tooltipFormatter?: (value: number) => string;
		height?: string;
		/** Accessible name of the picture and caption of its table. */
		label?: string;
		class?: string;
	}

	let {
		variant,
		data = [],
		range,
		matrixData = [],
		xCategories = [],
		yCategories = [],
		bands = false,
		legend = true,
		emptyColor,
		color,
		max,
		tooltipFormatter,
		height = "240px",
		class: className = "",
		...rest
	}: Props = $props();
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();
	const locale = useLocale();
	const write = $derived(tooltipFormatter ?? numberWriter(locale));

	function buildCalendarOption(
		t: ReturnType<typeof chartTokens>,
		palette: string[],
	): EChartsOption {
		const rampColor = color ?? palette[0];
		const dataMax = max ?? data.reduce((n, d) => Math.max(n, d[1]), 0);
		return withChartTheme({
			tooltip: {
				trigger: "item",
				valueFormatter: (v) => write(v as number),
				formatter: (p: any) => {
					const [day, v] = p.value;
					return tooltipText(day, [write(v)]);
				},
			},
			visualMap: {
				show: false,
				min: 0,
				max: dataMax,
				inRange: { color: [canvasColor(emptyColor ?? t.surfaceSunken), rampColor] },
				hoverLink: false,
			},
			calendar: {
				top: 24,
				left: 36,
				right: 12,
				range,
				cellSize: ["auto", 14],
				splitLine: { show: false },
				itemStyle: { borderRadius: 3, borderWidth: 0 },
				dayLabel: { firstDay: 1, color: t.textDisabled, fontSize: 10, fontFamily: t.fontSans },
				monthLabel: { color: t.textSecondary, fontSize: 11, fontFamily: t.fontSans },
				yearLabel: { show: false },
			},
			series: [
				{
					type: "heatmap",
					coordinateSystem: "calendar",
					animationDuration: 800,
					animationEasing: "cubicOut",
					data,
				},
			],
		}, scope.el);
	}

	function buildMatrixOption(
		t: ReturnType<typeof chartTokens>,
		palette: string[],
	): EChartsOption {
		const rampColor = color ?? palette[0];
		// Theme tokens are oklch; a visualMap stop has to be rgb (canvasColor).
		const empty = canvasColor(emptyColor ?? t.surfaceSunken);
		const dataMax = max ?? matrixData.reduce((n, d) => Math.max(n, d[2]), 0);
		return withChartTheme({
			// The labels are measured (theme.ts): the cells get the rest, and the band of the scale when there is none.
			grid: { top: 4, right: 4, bottom: legend ? 40 : 4, left: 4 },
			xAxis: {
				type: "category",
				data: xCategories,
				splitArea: { show: bands },
				axisLabel: { fontSize: 10, color: t.textDisabled, fontFamily: t.fontSans },
				axisTick: { show: false },
				axisLine: { show: false },
			},
			yAxis: {
				type: "category",
				data: yCategories,
				splitArea: { show: bands },
				axisLabel: { fontSize: 11, color: t.textSecondary, fontFamily: t.fontSans },
				axisTick: { show: false },
				axisLine: { show: false },
			},
			tooltip: {
				trigger: "item",
				valueFormatter: (v) => write(v as number),
				formatter: (p: any) => {
					const [x, y, v] = p.value;
					return tooltipText(`${yCategories[y] ?? y} · ${xCategories[x] ?? x}`, [write(v)]);
				},
			},
			visualMap: {
				show: legend,
				min: 0,
				max: dataMax,
				// A scale to read, not a range filter: the drag handles invited a control nobody needs.
				calculable: false,
				hoverLink: false,
				orient: "horizontal",
				left: "center",
				bottom: 4,
				itemWidth: 10,
				itemHeight: 120,
				text: [msg().charts.high, msg().charts.low],
				textStyle: { color: t.textSecondary, fontSize: 11, fontFamily: t.fontSans },
				inRange: { color: [empty, rampColor] },
			},
			series: [
				{
					type: "heatmap",
					data: matrixData,
					coordinateSystem: "cartesian2d",
					itemStyle: { borderRadius: 3 },
					emphasis: {
						itemStyle: {
							shadowBlur: 10,
							shadowColor: withAlpha(rampColor, 0.4),
						},
					},
					animationDuration: 800,
					animationDelay: (idx: number) => idx * 2,
				},
			],
		}, scope.el);
	}

	const option = $derived.by<EChartsOption>(() => {
		const t = chartTokens(scope.el);
		const palette = chartPalette(scope.el);
		return variant === "calendar"
			? buildCalendarOption(t, palette)
			: buildMatrixOption(t, palette);
	});
</script>

<ChartCanvas readable {...rest} {option} {height} class={className} />
