<script lang="ts">
	// ─── ScatterChart — pass series of [x,y] or [x,y,size] points ───────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { scatterSeries, bubbleSymbolSize } from "./series/scatter.js";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import { tooltipText } from "./tooltip.js";
	import type { ScatterSeries } from "./types.js";
	import { charts } from "../i18n/groups/charts.js";
	import { useLocale, useMessages } from "../i18n/state.svelte.js";
	import { numberWriter } from "../utils/format.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "xName" | "yName" | "xFormatter" | "yFormatter" | "valueFormatter" | "height" | "class" | "option" | "children"> {
		series: ScatterSeries[];
		xName?: string;
		yName?: string;
		xFormatter?: (v: number) => string;
		yFormatter?: (v: number) => string;
		valueFormatter?: (v: number) => string;
		height?: string;
		/** Accessible name of the picture and caption of its table. */
		label?: string;
		class?: string;
	}

	let { series, xName, yName, xFormatter, yFormatter, valueFormatter, height = "320px", class: className = "", ...rest }: Props =
		$props();
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();
	const msg = useMessages(charts);
	const locale = useLocale();

	const option = $derived.by<EChartsOption>(() => {
		// Auto-detect bubble mode from any point with a 3rd dimension
		const allPoints = series.flatMap((s) => s.data);
		const isBubble = allPoints.some((p) => p.length === 3);
		const maxSize = isBubble ? allPoints.reduce((n, p) => Math.max(n, (p[2] as number | undefined) ?? 0), -Infinity) : 0;
		const write = numberWriter(locale);
		const fmtX = xFormatter ?? valueFormatter ?? write;
		const fmtY = yFormatter ?? valueFormatter ?? write;
		const named = (name: string | undefined, text: string) => (name ? `${name}: ${text}` : text);

		return withChartTheme({
			// Room for the names of the axes and for the legend, each only when it is drawn.
			grid: { top: yName ? 32 : 12, bottom: (series.length > 1 ? 36 : 8) + (xName ? 22 : 0) },
			xAxis: {
				type: "value",
				name: xName,
				nameLocation: "middle",
				nameGap: 28,
				scale: true,
				// The last label ends at the end of the axis: centred on it, half of "15,000" is outside the chart.
				axisLabel: { formatter: (v: number) => fmtX(v), alignMaxLabel: "right" },
			},
			yAxis: {
				type: "value",
				name: yName,
				nameLocation: "end",
				nameTextStyle: { align: "left" },
				scale: true,
				axisLabel: { formatter: (v: number) => fmtY(v) },
			},
			tooltip: {
				trigger: "item",
				formatter: (p: any) => {
					const [x, y, z] = p.value;
					const at = [named(xName, fmtX(x)), named(yName, fmtY(y))];
					return tooltipText(p.seriesName, z === undefined ? at : [...at, `${msg().charts.size}: ${write(z)}`]);
				},
			},
			series: series.map((s) =>
				scatterSeries({
					name: s.name,
					data: s.data,
					...(s.color ? { itemStyle: { color: s.color } } : {}),
					...(isBubble ? { symbolSize: bubbleSymbolSize(6, 40, maxSize) } : {}),
				}),
			),
		}, scope.el);
	});
</script>

<ChartCanvas readable {...rest} {option} {height} class={className} />
