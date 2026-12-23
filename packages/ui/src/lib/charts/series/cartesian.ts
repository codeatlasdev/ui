// ─── Series of BarChart and LineChart (#2326): type, stack, second axis, line style and low-high band ──
import type { EChartsOption } from "echarts";
import { valueFormatting } from "../option.js";
import { withChartTheme } from "../theme.js";
import type { CartesianSeries } from "../types.js";
import { bandSeries, type Written } from "./band.js";
import { barData, endCorners } from "./bar-ends.js";
import { barSeries } from "./bar.js";
import { lineSeries, lonePoints } from "./line.js";

export interface Cartesian {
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
	yMin?: number;
	yMax?: number;
	yStep?: number;
	rightMin?: number;
	rightMax?: number;
	hideCategories?: boolean;
	titleFormatter?: (category: string) => string;
}

/** The themed option of a cartesian chart, and which of its series take the gradient fill. */
export function build(
	c: Cartesian,
	locale: () => string,
	scope: Element | null
): { option: EChartsOption; gradient: number[] } {
	const left = valueFormatting(locale, c.valueFormatter, c.axisFormatter);
	const right = valueFormatting(locale, c.rightValueFormatter);
	const series: Record<string, unknown>[] = [];
	const gradient: number[] = [];
	let bands = 0;
	let hasRight = false;
	const isBar = (s: CartesianSeries) => (s.type ?? c.kind) === "bar";
	// Every bar with its stack: the round end of a column goes on its last piece.
	const stacks = c.series
		.filter((s) => isBar(s) && !s.data.some(Array.isArray))
		.map((s) => ({
			of: s,
			data: s.data,
			colors: s.colors,
			stack: s.stack ?? (c.stacked ? "total" : undefined),
		}));

	for (const s of c.series) {
		const type = s.type ?? c.kind;
		const onRight = s.axis === "right";
		hasRight ||= onRight;
		const axis = onRight ? { [c.horizontal ? "xAxisIndex" : "yAxisIndex"]: 1 } : {};
		const color = s.color;
		const own = s.format
			? valueFormatting(locale, s.format).tooltip
			: onRight
				? right.tooltip
				: undefined;
		const line = {
			...(s.curve === "linear" ? { smooth: false } : {}),
			...(s.curve === "step" ? { smooth: false, step: "middle" } : {}),
		};

		if (s.data.some(Array.isArray)) {
			const write = (own ?? left.tooltip) as Written;
			series.push(...bandSeries(s, bands++, { ...line, ...axis }, write, c.horizontal));
			continue;
		}

		const bar = stacks.findIndex((b) => b.of === s);
		const stack = bar < 0 ? s.stack : stacks[bar].stack;
		const base = {
			name: s.name,
			data: s.data,
			...(stack ? { stack } : {}),
			...axis,
			...(own ? { tooltip: own } : {}),
		};
		if (type === "bar") {
			const itemStyle = { ...(color ? { color } : {}), borderRadius: endCorners(!!c.horizontal) };
			series.push(barSeries({ ...base, data: barData(stacks, bar, !!c.horizontal), itemStyle }));
			continue;
		}
		const filled = s.area ?? c.area;
		if (filled) gradient.push(series.length);
		series.push(
			lineSeries({
				...base,
				...lonePoints(s.data),
				...(color ? { color, lineStyle: { color }, itemStyle: { color } } : {}),
				...(s.dashed ? { lineStyle: { ...(color ? { color } : {}), type: "dashed" } } : {}),
				...(s.dots
					? {
							showSymbol: true,
							symbolSize: (_v: unknown, p: { dataIndex: number }) =>
								s.dots === true || (s.dots as boolean[])[p.dataIndex] ? 8 : 0,
						}
					: {}),
				...line,
				...(filled ? { areaStyle: {} } : {}),
			})
		);
	}

	const category = {
		type: "category" as const,
		data: c.categories,
		...(c.hideCategories ? { show: false } : {}),
		// The header of an axis tooltip is its axis pointer's label, shown or not.
		...(c.titleFormatter
			? { axisPointer: { label: { formatter: (p: any) => c.titleFormatter!(p.value) } } }
			: {}),
		...(c.kind === "line" ? { boundaryGap: !!c.area || c.series.some(isBar) } : {}),
	};
	const value = {
		type: "value" as const,
		axisLabel: left.axisLabel,
		min: c.yMin,
		max: c.yMax,
		interval: c.yStep,
	};
	const values = hasRight
		? [
				value,
				{
					type: "value" as const,
					axisLabel: right.axisLabel,
					min: c.rightMin,
					max: c.rightMax,
					splitLine: { show: false },
				},
			]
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
