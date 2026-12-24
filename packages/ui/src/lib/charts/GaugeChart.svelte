<script lang="ts">
	// ─── GaugeChart — KPI gauge, progress ring ───────────────────────────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartPalette } from "./palette.js";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";
	import { chartTokens, resolveZoneColor } from "./tokens.js";
	import type { GaugeZone } from "./types.js";

	const DEFAULT_ZONES: GaugeZone[] = [
		{ until: 0.3, color: "error" },
		{ until: 0.7, color: "warning" },
		{ until: 1, color: "success" },
	];

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "value" | "min" | "max" | "variant" | "zones" | "label" | "formatter" | "animated" | "animate" | "height" | "class" | "option" | "children"> {
		value: number;
		min?: number;
		max?: number;
		variant?: "default" | "ring";
		zones?: GaugeZone[];
		label?: string;
		formatter?: (value: number) => string;
		/** `false` draws the needle and the value in place; `animated={false}` does the same. */
		animate?: boolean;
		animated?: boolean;
		height?: string;
		class?: string;
	}

	let {
		value,
		min = 0,
		max = 100,
		variant = "default",
		zones = DEFAULT_ZONES,
		label,
		formatter,
		animate = true,
		animated = true,
		height = "280px",
		class: className = "",
		...rest
	}: Props = $props();
	// Tokens come from the theme island this chart sits in (the page when there is none).
	const scope = useChartScope();

	const option = $derived.by<EChartsOption>(() => {
		const t = chartTokens(scope.el);
		const fmt = formatter ?? ((v: number) => `${v}%`);

		const seriesBase = {
			type: "gauge" as const,
			min,
			max,
			data: [{ value, name: label ?? "" }],
			animationDuration: 1200,
			animationEasing: "cubicOut" as const,
			axisTick: { show: false },
			splitLine: { show: false },
			axisLabel: { show: false },
		};

		const detail = {
			valueAnimation: animated,
			formatter: (v: number) => fmt(v),
			fontFamily: t.fontSans,
			color: t.textPrimary,
		};

		// Under the value, never over the needle or its hub.
		const title = { show: !!label, fontFamily: t.fontSans, color: t.textSecondary, fontSize: 12 };

		if (variant === "ring") {
			const share = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
			return withChartTheme({
				tooltip: { trigger: "item", show: false },
				series: [
					{
						...seriesBase,
						startAngle: 90,
						endAngle: -270,
						radius: "80%",
						pointer: { show: false },
						axisLine: {
							lineStyle: {
								width: 8,
								color: [
									[share, chartPalette(scope.el)[0]],
									[1, t.outlineSubtle],
								],
							},
						},
						detail: { ...detail, fontSize: 36, fontWeight: "bold", offsetCenter: [0, label ? "-8%" : 0] },
						title: { ...title, offsetCenter: [0, "26%"] },
					},
				],
			}, scope.el);
		}

		return withChartTheme({
			tooltip: { trigger: "item", show: false },
			series: [
				{
					...seriesBase,
					startAngle: 200,
					endAngle: -20,
					pointer: { width: 5, length: "58%", itemStyle: { color: t.textPrimary } },
					anchor: { show: true, size: 12, itemStyle: { color: t.textPrimary, borderWidth: 0 } },
					axisLine: {
						lineStyle: {
							width: 18,
							color: zones.map((z) => [z.until, resolveZoneColor(z.color, t)]),
						},
					},
					detail: { ...detail, fontSize: 28, fontWeight: "bold", offsetCenter: [0, "60%"] },
					title: { ...title, offsetCenter: [0, "92%"] },
				},
			],
		}, scope.el);
	});
</script>

<ChartCanvas readable {...rest} {label} animate={animate && animated} {option} {height} class={className} />
