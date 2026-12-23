// ─── The ECharts instance of one chart: load, paint, keep painted, dispose ────────────────────────────
import type { ECharts, EChartsOption } from "echarts";
import { onDestroy } from "svelte";
import { reducedMotion } from "../stores/reduced-motion.svelte.js";
import { useCardLegend } from "./card-legend.js";
import { applyGradients } from "./gradient.js";
import { chartPalette } from "./palette.js";
import { resolveColors } from "./resolve-colors.js";
import { useChartScope } from "./tokens.js";

interface Chart {
	container: () => HTMLDivElement | null;
	option: () => EChartsOption;
	/** Nothing to draw yet: ECharts is not asked for. */
	empty: () => boolean;
	gradientSeries: () => readonly number[];
	animate: () => boolean;
	onhover: () => ((index: number | null) => void) | undefined;
	ondatum: () => ((index: number, series?: string) => void) | undefined;
}

/** Call during init. */
export function useEChart(c: Chart): void {
	const scope = useChartScope();
	const withoutCardLegend = useCardLegend();
	let chart = $state<ECharts | null>(null);
	// At this level so onDestroy can release them, whenever the import resolves.
	let ec: typeof import("echarts/core") | null = null;
	let ro: ResizeObserver | null = null;
	let add: typeof import("./echarts.js").register | null = null;

	/** The option as ECharts gets it: `var()` resolved on this element (or the scope that does not hold it), then the area fills. */
	function painted(): EChartsOption {
		const container = c.container();
		const el = scope.el && !scope.el.contains(container) ? scope.el : container;
		const resolved = resolveColors(withoutCardLegend(c.option()), el);
		const still = !c.animate() || reducedMotion.value;
		const moved = { ...resolved, animation: !still };
		const gradient = c.gradientSeries();
		return gradient.length
			? applyGradients(ec as any, moved, gradient, chartPalette(scope.el))
			: moved;
	}

	// The store follows the media query once one caller has asked; its listener is shared, so no teardown.
	$effect(() => void reducedMotion.init());

	// ECharts is loaded by the first chart that has data on its way: an empty one never asks for it (#2235).
	let started = false;
	$effect(() => {
		if (c.empty() || started) return;
		started = true;
		void import("./echarts.js").then(async ({ default: echarts, register }) => {
			await register(c.option());
			add = register;
			const container = c.container();
			if (!container) return;
			ec = echarts;
			chart = echarts.init(container, null, { renderer: "canvas", locale: "EN" });
			chart.setOption(painted());
			chart.on("click", (e) => {
				if (e.componentType === "series") c.ondatum()?.(e.dataIndex, e.seriesName || undefined);
			});
			chart.on("mouseover", (e) => c.onhover()?.(e.dataIndex));
			chart.on("mouseout", () => c.onhover()?.(null));
			// rAF ensures flex/grid layout has settled before reading dimensions
			requestAnimationFrame(() => chart?.resize());
			ro = new ResizeObserver(() => chart?.resize());
			ro.observe(container);
		});
	});

	// Re-apply whenever the built option changes: new data, or a theme change (chart options
	// read tokens through `trackTheme`, so they re-derive when the scheme/preset/style flips).
	$effect(() => {
		if (!chart) return;
		const next = painted();
		const draw = () => chart?.setOption(next, { replaceMerge: ["series"], lazyUpdate: false });
		// A type this chart did not have yet is registered first.
		const pending = add?.(next);
		if (pending) void pending.then(draw);
		else draw();
	});

	onDestroy(() => {
		ro?.disconnect();
		chart?.dispose();
	});
}
