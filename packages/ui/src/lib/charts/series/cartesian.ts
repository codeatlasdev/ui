// ─── Series of BarChart and LineChart (#2326): type, stack, second axis, line style and low-high band ──
import type { EChartsOption } from "echarts";
import { useLocale } from "../../i18n/state.svelte.js";
import { valueFormatting } from "../option.js";
import { withChartTheme } from "../theme.js";
import { useChartScope } from "../tokens.js";
import type { CartesianSeries } from "../types.js";
import { barSeries } from "./bar.js";
import { lineSeries } from "./line.js";

interface Cartesian {
	series: CartesianSeries[];
	categories: string[];
	/** The type of a series that names none: the chart it is in. */
	kind: "bar" | "line";
	stacked?: boolean;
	area?: boolean;
	horizontal?: boolean;
	valueFormatter?: (value: number) => string;
	axisFormatter?: (value: number) => string;
	rightValueFormatter?: (value: number) => string;
}

/**
 * Call during init. The returned function gives the themed option of a chart and which of its series take the
 * gradient fill; tokens come from the theme island the chart sits in (the page when there is none).
 */
export function useCartesian() {
	const locale = useLocale();
	const scope = useChartScope();
	return (c: Cartesian) => build(c, locale, scope.el);
}

function build(
	c: Cartesian,
	locale: () => string,
	scope: Element | null
): { option: EChartsOption; gradient: number[] } {
	const left = valueFormatting(locale, c.valueFormatter, c.axisFormatter);
	const right = valueFormatting(locale, c.rightValueFormatter);
	const series: Record<string, unknown>[] = [];
	const gradient: number[] = [];
	let bars = false;
	let bands = 0;
	let hasRight = false;

	for (const s of c.series) {
		const type = s.type ?? c.kind;
		const onRight = s.axis === "right";
		hasRight ||= onRight;
		bars ||= type === "bar";
		const axis = onRight ? { [c.horizontal ? "xAxisIndex" : "yAxisIndex"]: 1 } : {};
		const color = s.color;
		const line = {
			...(s.curve === "linear" ? { smooth: false } : {}),
			...(s.curve === "step" ? { smooth: false, step: "middle" } : {}),
		};

		if (s.data.some(Array.isArray)) {
			// ECharts has no range area: an unpainted line at `low`, and `high - low` stacked on it, filled.
			const pairs = s.data.map((d) => (Array.isArray(d) ? d : null));
			const edge = {
				name: s.name,
				stack: `ca-band-${bands++}`,
				stackStrategy: "all",
				symbol: "none",
				lineStyle: { opacity: 0 },
				...(color ? { itemStyle: { color } } : {}),
				...line,
				...axis,
			};
			// Each end is written as that axis' tooltip writes any value.
			const write = (onRight ? right : left).tooltip as { valueFormatter: (v: number) => string };
			series.push(
				lineSeries({
					...edge,
					data: pairs.map((p) => p?.[0] ?? null),
					silent: true,
					tooltip: { show: false },
				}),
				lineSeries({
					...edge,
					data: pairs.map((p) => (p ? p[1] - p[0] : null)),
					areaStyle: { opacity: 0.2, ...(color ? { color } : {}) },
					tooltip: {
						valueFormatter: (_: unknown, i: number) => {
							const p = pairs[i];
							return p ? `${write.valueFormatter(p[0])} – ${write.valueFormatter(p[1])}` : "";
						},
					},
				})
			);
			continue;
		}

		const stack = s.stack ?? (c.stacked && type === "bar" ? "total" : undefined);
		const base = {
			name: s.name,
			data: s.data,
			...(stack ? { stack } : {}),
			...axis,
			...(onRight ? { tooltip: right.tooltip } : {}),
		};
		if (type === "bar") {
			series.push(
				barSeries({
					...base,
					...(color ? { itemStyle: { color, borderRadius: [6, 6, 0, 0] } } : {}),
				})
			);
			continue;
		}
		const filled = s.area ?? c.area;
		if (filled) gradient.push(series.length);
		series.push(
			lineSeries({
				...base,
				...(color ? { color, lineStyle: { color }, itemStyle: { color } } : {}),
				...(s.dashed ? { lineStyle: { ...(color ? { color } : {}), type: "dashed" } } : {}),
				...line,
				...(filled ? { areaStyle: {} } : {}),
			})
		);
	}

	const category = {
		type: "category" as const,
		data: c.categories,
		...(c.kind === "line" ? { boundaryGap: !!c.area || bars } : {}),
	};
	const value = { type: "value" as const, axisLabel: left.axisLabel };
	const values = hasRight
		? [value, { type: "value" as const, axisLabel: right.axisLabel, splitLine: { show: false } }]
		: value;
	return {
		option: withChartTheme(
			{
				xAxis: c.horizontal ? values : category,
				yAxis: c.horizontal ? { ...category, inverse: true } : values,
				tooltip: left.tooltip,
				// A band is two series under one name: alone it still needs no legend.
				...(bands && c.series.length === 1 ? { legend: { show: false }, grid: { bottom: 8 } } : {}),
				series: series as EChartsOption["series"],
			},
			scope
		),
		gradient,
	};
}
