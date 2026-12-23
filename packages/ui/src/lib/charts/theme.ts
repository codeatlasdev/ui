// ─── Glass chart theme — internal only ─────────────────────────────────────────
// Every public chart component funnels its ECharts option through `withChartTheme()`: consumers never see this.
//
// Hover design rules (do not violate — regressions were painful to fix):
// 1. NO blur/focus:'series' on line charts — dimming makes lines disappear.
// 2. axisPointer: 'line' for line/scatter, 'shadow' for bar (auto-detected).
// 3. Emphasis = enlarge/glow the hovered element, leave others untouched.
// 4. Canvas API colors must be hex/rgba — oklch from chartTokens() won't work.

import type { EChartsOption } from "echarts";
import { chartPalette } from "./palette.js";
import { type ChartTokens, chartTokens } from "./tokens.js";
import { type AxisPointerType, besidePointer, chartAxisPointer, chartTooltip } from "./tooltip.js";

// ── Axis ───────────────────────────────────────────────────────────────────────

export function chartAxis(t: ChartTokens = chartTokens()): { xAxis: object; yAxis: object } {
	const shared = {
		axisLine: { lineStyle: { color: t.outlineSubtle } },
		axisTick: { show: false },
		splitLine: { lineStyle: { color: t.outlineSubtle, type: "dashed" as const } },
		axisLabel: {
			color: t.textSecondary,
			fontFamily: t.fontSans,
			fontSize: 11,
			fontWeight: "400",
			margin: 8,
		},
		nameTextStyle: { color: t.textSecondary, fontFamily: t.fontSans, fontSize: 11 },
	};
	return { xAxis: shared, yAxis: shared };
}

// ── Legend ─────────────────────────────────────────────────────────────────────

export function chartLegend(t: ChartTokens = chartTokens()): EChartsOption["legend"] {
	return {
		// More names than fit one line page sideways: a wrapped second line covered the axis labels.
		type: "scroll",
		pageTextStyle: { color: t.textSecondary },
		pageIconColor: t.textSecondary,
		pageIconInactiveColor: t.textDisabled,
		// On the edge of the box: at ECharts' own 15px it sat on the axis labels (#2406).
		bottom: 0,
		textStyle: { color: t.textSecondary, fontFamily: t.fontSans, fontSize: 12, fontWeight: 500 },
		icon: "roundRect",
		itemWidth: 8,
		itemHeight: 8,
		itemGap: 14,
		inactiveColor: t.textDisabled,
		inactiveBorderColor: "transparent",
	};
}

// ── Master merge ───────────────────────────────────────────────────────────────

/**
 * Deep-merges the glass theme into a raw EChartsOption. Caller overrides win.
 *
 * axisPointer is auto-detected:
 *   - `tooltip.trigger === 'item'` (pie/gauge/radar) → none
 *   - any series with `type: 'bar'` → shadow
 *   - everything else → line crosshair
 */
export function withChartTheme(option: EChartsOption, scope: Element | null = null): EChartsOption {
	const t = chartTokens(scope);
	const palette = chartPalette(scope);
	const ax = chartAxis(t);

	const callerTrigger = (option.tooltip as Record<string, unknown> | undefined)?.trigger;
	const isItemTrigger = callerTrigger === "item";
	// A scatter names its points one by one and still has two axes: they decide the look, not the trigger (#2406).
	const hasAxes = !isItemTrigger || !!option.xAxis || !!option.yAxis;
	const vertical = (option.yAxis as { type?: string } | undefined)?.type !== "category";

	const callerAP = (
		(option.tooltip as Record<string, unknown> | undefined)?.axisPointer as
			| Record<string, unknown>
			| undefined
	)?.type;
	const hasBar =
		!isItemTrigger &&
		Array.isArray(option.series) &&
		(option.series as Record<string, unknown>[]).some((s) => s?.type === "bar");
	const apType: AxisPointerType = isItemTrigger
		? "none"
		: callerAP === "shadow" || callerAP === "line"
			? callerAP
			: hasBar
				? "shadow"
				: "line";

	const hasLegend = !hasAxes || !Array.isArray(option.series) || option.series.length !== 1;
	const cartesianDefaults = !hasAxes
		? {}
		: {
				grid: { top: 12, right: 16, bottom: hasLegend ? 36 : 8, left: 4, containLabel: true },
				xAxis: ax.xAxis,
				yAxis: ax.yAxis,
			};

	const base: EChartsOption = {
		backgroundColor: "transparent",
		color: palette,
		textStyle: { fontFamily: t.fontSans, fontSize: 12, color: t.textPrimary },
		tooltip: isItemTrigger
			? { ...chartTooltip(t), trigger: "item" }
			: {
					...chartTooltip(t),
					trigger: "axis",
					axisPointer: chartAxisPointer(apType, t, scope),
					...(vertical ? { position: besidePointer } : {}),
				},
		// One series is named by the chart's title: a legend for it repeats the title (#2237). A pie names its slices.
		legend: { ...chartLegend(t), show: hasLegend },
		...cartesianDefaults,
	};

	return deepMerge(base, option) as EChartsOption;
}

// ── Utilities ──────────────────────────────────────────────────────────────────

/** Naive deep merge of plain objects: an `undefined` in b keeps a; arrays from b win, each of two axes over a. */
function deepMerge(a: object, b: object): object {
	const out: Record<string, unknown> = { ...a };
	for (const [k, bv] of Object.entries(b)) {
		if (bv === undefined) continue;
		const av = (a as Record<string, unknown>)[k];
		const merge = (v: object) => deepMerge(av as object, v);
		const axes = Array.isArray(bv) && k.endsWith("Axis");
		out[k] = isPlain(av) && axes ? bv.map(merge) : isPlain(av) && isPlain(bv) ? merge(bv) : bv;
	}
	return out;
}

function isPlain(val: unknown): val is object {
	return typeof val === "object" && val !== null && !Array.isArray(val);
}
