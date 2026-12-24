<script lang="ts">
	// ─── RadarChart — indicators + multi-series ─────────────────────────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import { chartTokens } from "./tokens.js";
	import type { RadarIndicator, RadarSeries } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "indicators" | "series" | "height" | "class" | "option" | "readable" | "children"> {
		/** Names the picture for assistive technology, which reads its data as a table. */
		label?: string;
		indicators: RadarIndicator[];
		series: RadarSeries[];
		height?: string;
		class?: string;
	}

	let { indicators, series, height = "340px", class: className = "", ...rest }: Props = $props();
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();

	const option = $derived.by<EChartsOption>(() => {
		const t = chartTokens(scope.el);
		return withChartTheme({
			tooltip: { trigger: "item" },
			legend: series.length > 1 ? { data: series.map((s) => s.name) } : undefined,
			radar: {
				// Raised and a little smaller: the legend sits at the bottom, under the lowest axis name.
				center: ["50%", "46%"],
				radius: "62%",
				indicator: indicators,
				splitArea: { areaStyle: { opacity: 0.03 } },
				splitLine: { lineStyle: { color: t.outlineSubtle } },
				axisLine: { lineStyle: { color: t.outlineSubtle } },
				axisName: { color: t.textSecondary, fontFamily: t.fontSans, fontSize: 12 },
			},
			series: [
				{
					type: "radar",
					animationDuration: 1000,
					animationEasing: "cubicOut",
					...(series.length > 1 ? { emphasis: { focus: "self" } } : {}),
					data: series.map((s) => ({
						name: s.name,
						value: s.values,
						areaStyle: { opacity: series.length > 1 ? 0.15 : 0.2 },
						...(s.color ? { itemStyle: { color: s.color } } : {}),
						...(s.color || s.dashed
							? { lineStyle: { ...(s.color ? { color: s.color } : {}), ...(s.dashed ? { type: "dashed" } : {}) } }
							: {}),
					})),
				},
			],
		}, scope.el);
	});
</script>

<ChartCanvas readable {...rest} {option} {height} class={className} />
