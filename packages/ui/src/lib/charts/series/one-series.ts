// ─── One bar or line series of a cartesian chart, with its presentation (#2326, #2729) ────────────────
import type { CartesianSeries } from "../types.js";
import { barData, endCorners, type Bar } from "./bar-ends.js";
import { barSeries } from "./bar.js";
import { lineSeries, lonePoints, marked } from "./line.js";

/** How the line runs between two points; `step` holds each value to the middle of the gap. */
export function curveOf(s: CartesianSeries): Record<string, unknown> {
	if (!s.curve || s.curve === "smooth") return {};
	if (s.curve === "linear") return { smooth: false };
	const step = s.curve === "step" ? "middle" : s.curve === "step-start" ? "start" : "end";
	return { smooth: false, step };
}

export function bar(s: CartesianSeries, base: object, stacks: Bar[], at: number, flat: boolean) {
	const itemStyle = {
		...(s.color ? { color: s.color } : {}),
		...(s.opacity === undefined ? {} : { opacity: s.opacity }),
		borderRadius: endCorners(flat, false, s.radius),
	};
	const width = s.barWidth === undefined ? {} : { barMaxWidth: s.barWidth };
	return barSeries({ ...base, ...width, data: barData(stacks, at, flat), itemStyle });
}

export function line(s: CartesianSeries, base: object, filled: boolean) {
	const { color } = s;
	const stroke = {
		...(color ? { color } : {}),
		...(s.strokeWidth === undefined ? {} : { width: s.strokeWidth }),
		...(s.dashed ? { type: s.dashed === true ? "dashed" : s.dashed } : {}),
	};
	return lineSeries({
		...base,
		...lonePoints(s.data),
		...(color ? { color, itemStyle: { color } } : {}),
		...(Object.keys(stroke).length ? { lineStyle: stroke } : {}),
		...(s.dots ? marked(s.dots, s.dotSize) : {}),
		...curveOf(s),
		...(filled ? { areaStyle: s.opacity === undefined ? {} : { opacity: s.opacity } } : {}),
	});
}
