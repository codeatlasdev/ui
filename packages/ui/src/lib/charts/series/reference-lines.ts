// ─── Reference lines of BarChart and LineChart (#2378): a mark line, and the same in words ───────────
import type { EChartsOption } from "echarts";
import { charts } from "../../i18n/groups/charts.js";
import { useMessages } from "../../i18n/state.svelte.js";
import { chartTokens, useChartScope } from "../tokens.js";
import type { ReferenceLine } from "../types.js";

type Built = { option: EChartsOption; gradient: number[] };

/** Call during init. The returned function adds `lines` to a built cartesian option. */
export function useReferenceLines() {
	const msg = useMessages(charts);
	const scope = useChartScope();
	return (built: Built, lines: ReferenceLine[] | undefined): Built & { notes?: string[] } => {
		if (!lines?.length) return built;
		const option = built.option as Record<string, any>;
		const t = chartTokens(scope.el);
		const horizontal = option.yAxis.type === "category";
		const categories: string[] = (horizontal ? option.yAxis : option.xAxis).data;
		const write = (l: ReferenceLine) =>
			l.axis === "y" ? option.tooltip.valueFormatter(l.value) : String(l.value);
		// `y` is a value and `x` a category, also when the bars lie down and the axes swap.
		const key = (l: ReferenceLine) => ((l.axis === "y") === horizontal ? "xAxis" : "yAxis");
		const carrier = {
			type: "line",
			name: "ca-reference",
			// Unpainted points at the values: the axis reaches a target the data never does.
			data: lines
				.filter((l) => l.axis === "y")
				.map((l) => (horizontal ? [l.value, categories[0]] : [categories[0], l.value])),
			symbol: "none",
			lineStyle: { opacity: 0 },
			silent: true,
			tooltip: { show: false },
			markLine: {
				silent: true,
				symbol: "none",
				lineStyle: { color: t.textSecondary, width: 1 },
				data: lines.map((l) => ({
					[key(l)]: l.value,
					lineStyle: { type: l.dashed ? "dashed" : "solid" },
					label: {
						position: "insideEndTop",
						formatter: () => l.label ?? write(l),
						color: t.textSecondary,
						fontFamily: t.fontSans,
						fontSize: 11,
					},
				})),
			},
		};
		// The label stands past the line: on a line at the edge of the plot it needs a line of text there.
		const side = horizontal ? "right" : "top";
		const room = lines.some((l) => l.axis === "y")
			? Math.max(option.grid[side], 24)
			: option.grid[side];
		return {
			...built,
			option: {
				...option,
				grid: { ...option.grid, [side]: room },
				legend: { ...option.legend, data: [...new Set(option.series.map((s: any) => s.name))] },
				series: [...option.series, carrier],
			} as EChartsOption,
			notes: lines.map(
				(l) => `${msg().charts.referenceLine}: ${l.label ? `${l.label}, ` : ""}${write(l)}`
			),
		};
	};
}
