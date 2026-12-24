<script lang="ts">
	// ─── GaugeChart — KPI gauge, progress ring ───────────────────────────────────
	import type { ComponentProps } from "svelte";
	import type { EChartsOption } from "echarts";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { gaugeLayout } from "./gauge-layout.js";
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

	// The box decides the sizes. Before it is measured (the server, a test) a box of the given height stands for it.
	let box = $state.raw<{ width: number; height: number } | null>(null);
	function measure(node: HTMLElement) {
		const read = () => {
			const { clientWidth: width, clientHeight: tall } = node;
			if (width && tall && (width !== box?.width || tall !== box.height)) box = { width, height: tall };
		};
		read();
		const observer = new ResizeObserver(read);
		observer.observe(node);
		return () => observer.disconnect();
	}

	const option = $derived.by<EChartsOption>(() => {
		const t = chartTokens(scope.el);
		const fmt = formatter ?? ((v: number) => `${v}%`);
		const tall = box?.height ?? (Number.parseFloat(height) || 280);
		const at = gaugeLayout(box?.width ?? tall * 1.3, tall, {
			ring: variant === "ring",
			chars: Math.max(fmt(value).length, fmt(max).length),
			label: !!label,
		});

		const seriesBase = {
			type: "gauge" as const,
			min,
			max,
			data: [{ value, name: label ?? "" }],
			animationDuration: 1200,
			animationEasing: "cubicOut" as const,
			center: ["50%", at.cy],
			radius: at.radius,
			axisTick: { show: false },
			splitLine: { show: false },
			axisLabel: { show: false },
		};

		const detail = {
			valueAnimation: animated,
			formatter: (v: number) => fmt(v),
			fontFamily: t.fontSans,
			color: t.textPrimary,
			fontSize: at.valueSize,
			fontWeight: "bold" as const,
			offsetCenter: [0, at.valueY],
		};

		// Under the value, never over the needle or its hub.
		const title = {
			show: !!label,
			fontFamily: t.fontSans,
			color: t.textSecondary,
			fontSize: at.labelSize,
			width: at.labelWidth,
			overflow: "truncate" as const,
			offsetCenter: [0, at.labelY],
		};

		if (variant === "ring") {
			const share = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
			return withChartTheme({
				tooltip: { trigger: "item", show: false },
				series: [
					{
						...seriesBase,
						startAngle: 90,
						endAngle: -270,
						pointer: { show: false },
						axisLine: {
							lineStyle: {
								width: at.track,
								color: [
									[share, chartPalette(scope.el)[0]],
									[1, t.outlineSubtle],
								],
							},
						},
						detail,
						title,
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
					pointer: { show: at.needle, width: 5, length: "58%", itemStyle: { color: t.textPrimary } },
					anchor: { show: at.needle, size: 12, itemStyle: { color: t.textPrimary, borderWidth: 0 } },
					axisLine: {
						lineStyle: {
							width: at.track,
							color: zones.map((z) => [z.until, resolveZoneColor(z.color, t)]),
						},
					},
					detail,
					title,
				},
			],
		}, scope.el);
	});
</script>

<ChartCanvas readable {...rest} {label} animate={animate && animated} {option} {height} class={className} {@attach measure} />
