import type { EChartsOption } from "echarts";
import { numberWriter } from "../utils/format.js";

/** `ready` unless the chart is loading or has nothing to draw (`empty` prop or no data). */
export function chartStatus(
	loading: boolean,
	empty: boolean,
	hasData: boolean
): "ready" | "loading" | "empty" {
	return loading ? "loading" : empty || !hasData ? "empty" : "ready";
}

/**
 * Value formatting shared by the axis charts: y-axis ticks use `axisFormatter ?? valueFormatter`, the tooltip
 * uses `valueFormatter`; without one a number is written in the app's locale (`1.500` in pt-BR). Spread `axisLabel`
 * into the value axis and `tooltip` into the option.
 */
export function valueFormatting(
	locale: () => string,
	valueFormatter: (value: number) => string = numberWriter(locale),
	axisFormatter = valueFormatter
): {
	axisLabel: { formatter: (v: number) => string };
	tooltip: EChartsOption["tooltip"];
} {
	return {
		axisLabel: { formatter: (v) => axisFormatter(v) },
		tooltip: {
			valueFormatter: (v) => (typeof v === "number" ? valueFormatter(v) : String(v ?? "")),
		},
	};
}
