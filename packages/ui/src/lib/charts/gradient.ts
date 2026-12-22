// ─── Canvas area-fill gradient ─────────────────────────────────────────────────
// Must run after echarts is loaded (needs echarts.graphic.LinearGradient).
// Color must be hex/rgba, not oklch — see palette.ts.

import type { EChartsOption } from "echarts";
import { withAlpha } from "./palette.js";

type EchartsGraphicModule = {
	graphic: { LinearGradient: new (...a: unknown[]) => unknown };
};

export function chartGradient(
	echarts: EchartsGraphicModule,
	color: string,
	alphaTop = 0.28,
	alphaBottom = 0.01
): unknown {
	return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
		{ offset: 0, color: withAlpha(color, alphaTop) },
		{ offset: 1, color: withAlpha(color, alphaBottom) },
	]);
}

/**
 * The area fill of the series at `indices`: their own line or item colour, else the one ECharts gives them
 * (the next palette slot per name, among the series with no colour of their own).
 */
export function applyGradients(
	echarts: EchartsGraphicModule,
	option: EChartsOption,
	indices: readonly number[],
	palette: readonly string[]
): EChartsOption {
	if (!indices.length || !Array.isArray(option.series)) return option;
	const rows = option.series as Record<string, any>[];
	const own = (s: Record<string, any>): string | undefined =>
		s.lineStyle?.color ?? s.itemStyle?.color;
	const auto = [...new Set(rows.filter((s) => !own(s)).map((s) => s.name))];
	const series = rows.map((s, i) => {
		if (!indices.includes(i)) return s;
		const color = own(s) ?? palette[auto.indexOf(s.name) % palette.length];
		return { ...s, areaStyle: { ...s.areaStyle, color: chartGradient(echarts, color) } };
	});
	return { ...option, series: series as EChartsOption["series"] };
}
