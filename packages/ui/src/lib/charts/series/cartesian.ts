// ─── Series of BarChart and LineChart (#2326): type, stack, second axis, line style and low-high band ──
import type { EChartsOption } from "echarts";
import { useLocale } from "../../i18n/state.svelte.js";
import { valueFormatting } from "../option.js";
import { withChartTheme } from "../theme.js";
import { useChartScope } from "../tokens.js";
import type { CartesianSeries } from "../types.js";
import { barData, endCorners } from "./bar-ends.js";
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
	let bands = 0;
	let hasRight = false;
	const isBar = (s: CartesianSeries) => (s.type ?? c.kind) === "bar";
	// Every bar with its stack: the round end of a column goes on its last piece.
	const stacks = c.series
		.filter((s) => isBar(s) && !s.data.some(Array.isArray))
		.map((s) => ({ of: s, data: s.data, stack: s.stack ?? (c.stacked ? "total" : undefined) }));

	for (const s of c.series) {
		const type = s.type ?? c.kind;
		const onRight = s.axis === "right";
		hasRight ||= onRight;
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

		const bar = stacks.findIndex((b) => b.of === s);
		const stack = bar < 0 ? s.stack : stacks[bar].stack;
		const base = {
			name: s.name,
			data: s.data,
			...(stack ? { stack } : {}),
			...axis,
			...(onRight ? { tooltip: right.tooltip } : {}),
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
		...(c.kind === "line" ? { boundaryGap: !!c.area || c.series.some(isBar) } : {}),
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
