// ─── The ECharts instance of one chart: load, paint, keep painted, dispose ────────────────────────────
import type { ECharts, EChartsOption } from "echarts";
import { onDestroy } from "svelte";
import { colorScheme } from "../stores/color-scheme.svelte.js";
import { reducedMotion } from "../stores/reduced-motion.svelte.js";
import { useCardLegend } from "./card-legend.js";
import { applyGradients } from "./gradient.js";
import type { MountedChart } from "./mounted-chart.js";
import { chartPalette } from "./palette.js";
import { resolveColors } from "./resolve-colors.js";
import { useChartScope } from "./tokens.js";

/** Call during init. */
export function useEChart(c: MountedChart): void {
	const scope = useChartScope();
	const withoutCardLegend = useCardLegend();
	let chart = $state<ECharts | null>(null);
	// At this level so onDestroy can release them, whenever the import resolves.
	let ec: typeof import("echarts/core") | null = null;
	let ro: ResizeObserver | null = null;

	/** The theme of the last paint. A new theme repaints the same data, so nothing grows again. */
	let theme = "";

	/** The option as ECharts gets it: `var()` resolved on this element (or the scope that does not hold it), then the area fills. */
	function painted(): EChartsOption {
		const container = c.container();
		const el = scope.el && !scope.el.contains(container) ? scope.el : container;
		const resolved = resolveColors(withoutCardLegend(c.option()), el);
		const now = `${colorScheme.resolved} ${colorScheme.preset} ${colorScheme.style}`;
		const turned = theme !== "" && theme !== now;
		theme = now;
		const still = turned || !c.animate() || reducedMotion.value;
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
		// ECharts copies its layout handlers at `init`, so a series type has to be registered before it.
		if (started || c.empty() || ![c.option().series].flat().length) return;
		started = true;
		void import("./echarts.js").then(async ({ default: echarts, register }) => {
			await register(c.option());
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
		chart.setOption(painted(), { replaceMerge: ["series"], lazyUpdate: false });
	});

	onDestroy(() => {
		ro?.disconnect();
		chart?.dispose();
	});
}
