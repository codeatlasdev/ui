// ─── Series of BarChart and LineChart (#2326): type, stack, second axis, line style and low-high band ──
import type { EChartsOption } from "echarts";
import { valueFormatting } from "../option.js";
import { withChartTheme } from "../theme.js";
import type { CartesianSeries } from "../types.js";
import { bandSeries, type Written } from "./band.js";
import { bar, curveOf, line } from "./one-series.js";
import { whole } from "./whole-ticks.js";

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
	rowTitle?: (category: string, index: number) => string;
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
			radius: s.radius,
			stack: s.stack ?? (c.stacked ? "total" : undefined),
		}));

	for (const s of c.series) {
		const type = s.type ?? c.kind;
		const onRight = s.axis === "right";
		hasRight ||= onRight;
		const axis = onRight ? { [c.horizontal ? "xAxisIndex" : "yAxisIndex"]: 1 } : {};
		const own = s.rowFormat
			? {
					valueFormatter: (v: unknown, i: number) =>
						typeof v === "number" ? s.rowFormat!(v, i) : String(v ?? ""),
				}
			: s.format
				? valueFormatting(locale, s.format).tooltip
				: onRight
					? right.tooltip
					: undefined;

		if (s.data.some(Array.isArray)) {
			const write = (own ?? left.tooltip) as Written;
			series.push(...bandSeries(s, bands++, { ...curveOf(s), ...axis }, write, c.horizontal));
			continue;
		}

		const at = stacks.findIndex((b) => b.of === s);
		const stack = at < 0 ? s.stack : stacks[at].stack;
		const base = {
			name: s.name,
			data: s.data,
			...(stack ? { stack } : {}),
			...axis,
			...(own ? { tooltip: own } : {}),
		};
		if (type === "bar") {
			// ECharts takes one width per stack (the last series'), so every bar of it gets the named one.
			const barWidth = stack
				? stacks.findLast((b) => b.stack === stack && b.of.barWidth !== undefined)?.of.barWidth
				: s.barWidth;
			series.push(bar({ ...s, barWidth }, base, stacks, at, !!c.horizontal));
			continue;
		}
		const filled = !!(s.area ?? c.area);
		// An `opacity` is a flat fill; without one the area fades to the baseline.
		if (filled && s.opacity === undefined) gradient.push(series.length);
		series.push(line(s, base, filled));
	}

	const title =
		c.rowTitle || c.titleFormatter
			? (p: any) =>
					c.rowTitle
						? c.rowTitle(p.value, p.seriesData?.[0]?.dataIndex ?? c.categories.indexOf(p.value))
						: c.titleFormatter!(p.value)
			: undefined;
	const category = {
		type: "category" as const,
		data: c.categories,
		...(c.hideCategories ? { show: false } : {}),
		// The header of an axis tooltip is its axis pointer's label, shown or not.
		...(title ? { axisPointer: { label: { formatter: title } } } : {}),
		...(c.kind === "line" ? { boundaryGap: !!c.area || c.series.some(isBar) } : {}),
	};
	const value = {
		type: "value" as const,
		// Long amounts lying side by side, or a chart too short for every tick: skip one, never overlap.
		axisLabel: { ...left.axisLabel, hideOverlap: true },
		min: c.yMin,
		max: c.yMax,
		interval: c.yStep,
		...whole(c.series, "left"),
	};
	const values = hasRight
		? [
				value,
				{
					type: "value" as const,
					axisLabel: { ...right.axisLabel, hideOverlap: true },
					min: c.rightMin,
					max: c.rightMax,
					...whole(c.series, "right"),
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
