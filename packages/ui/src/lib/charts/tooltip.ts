// ─── Tooltip and crosshair of every chart ──────────────────────────────────────
// A tooltip is read over the data: its fill is opaque in every surface style (#2406).

import type { EChartsOption } from "echarts";
import { escapeHtml } from "../utils/html.js";
import { chartPalette, withAlpha } from "./palette.js";
import { type ChartTokens, chartTokens } from "./tokens.js";

/** Beside the pointer and at the top of the plot: over the axis labels and the legend it hid what it explains. */
export function besidePointer(
	point: number[],
	_params: unknown,
	_dom: unknown,
	_rect: unknown,
	size: { contentSize: number[]; viewSize: number[] }
): [number, number] {
	const GAP = 16;
	const [width] = size.contentSize;
	// The gap shrinks before the box changes side: on the left it covers the value axis of a narrow card.
	const right = Math.min(point[0] + GAP, size.viewSize[0] - width);
	return [right > point[0] ? right : Math.max(0, point[0] - GAP - width), 8];
}

export function chartTooltip(t: ChartTokens = chartTokens()): EChartsOption["tooltip"] {
	return {
		backgroundColor: "transparent",
		borderWidth: 0,
		padding: 0,
		confine: true,
		transitionDuration: 0,
		textStyle: { color: t.textPrimary, fontFamily: t.fontSans, fontSize: 12 },
		extraCssText: [
			`background:${t.surfaceOverlay}`,
			`border:1px solid ${t.outline}`,
			`border-radius:${t.radiusMd}`,
			`box-shadow:${t.glassShadow}`,
			"padding:8px 12px",
			`color:${t.textPrimary}`,
			`font-family:${t.fontSans}`,
			"font-size:12px",
			"line-height:1.7",
			"font-variant-numeric:tabular-nums",
			"pointer-events:none",
		].join(";"),
	};
}

/** A tooltip's HTML from plain text: ECharts prints a formatter's string as markup, and a name comes from the app's data. */
export function tooltipText(title: string, values: string[]): string {
	const rows = values.map((v) => `<b>${escapeHtml(v)}</b>`);
	return (title ? [escapeHtml(title), ...rows] : rows).join("<br/>");
}

export type AxisPointerType = "line" | "shadow" | "none";

export function chartAxisPointer(
	type: AxisPointerType,
	t: ChartTokens = chartTokens(),
	scope: Element | null = null
): object {
	if (type === "none") return {};
	if (type === "shadow") {
		return { type: "shadow", shadowStyle: { color: "rgba(150,150,150,0.06)" } };
	}
	return {
		type: "line",
		lineStyle: { color: withAlpha(chartPalette(scope)[0], 0.45), type: "dashed", width: 1 },
		label: {
			backgroundColor: t.surfaceOverlay,
			borderColor: t.outline,
			borderWidth: 1,
			color: t.textPrimary,
			fontFamily: t.fontSans,
			fontSize: 11,
			padding: [4, 8],
		},
	};
}
