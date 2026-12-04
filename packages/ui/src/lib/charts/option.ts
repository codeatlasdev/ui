import type { EChartsOption } from "echarts";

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
 * uses `valueFormatter`. Spread `axisLabel` into the value axis and `tooltip` into the option.
 */
export function valueFormatting(
	valueFormatter?: (value: number) => string,
	axisFormatter?: (value: number) => string
): {
	axisLabel: { formatter: (v: number) => string } | undefined;
	tooltip: EChartsOption["tooltip"];
} {
	const tick = axisFormatter ?? valueFormatter;
	return {
		axisLabel: tick ? { formatter: (v: number) => tick(v) } : undefined,
		tooltip: valueFormatter ? { valueFormatter: (v) => valueFormatter(v as number) } : undefined,
	};
}
