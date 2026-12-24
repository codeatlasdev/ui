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
		// A right line needs a right axis; without one it reads on the left.
		const values = horizontal ? option.xAxis : option.yAxis;
		const onRight = (l: ReferenceLine) =>
			l.axis === "y" && l.side === "right" && Array.isArray(values);
		const write = (l: ReferenceLine) => {
			if (l.axis !== "y") return String(l.value);
			return onRight(l)
				? values[1].axisLabel.formatter(l.value)
				: option.tooltip.valueFormatter(l.value);
		};
		// `y` is a value and `x` a category, also when the bars lie down and the axes swap.
		const key = (l: ReferenceLine) => ((l.axis === "y") === horizontal ? "xAxis" : "yAxis");
		const tones = {
			neutral: t.textSecondary,
			subtle: t.outline,
			brand: t.brand,
			success: t.success,
			warning: t.warning,
			error: t.error,
			info: t.info,
		};
		const carrier = (own: ReferenceLine[], side: object) => ({
			...side,
			type: "line",
			name: "ca-reference",
			// Unpainted points at the values: the axis reaches a target the data never does.
			data: own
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
				data: own.map((l) => ({
					[key(l)]: l.value,
					lineStyle: {
						type: l.dashed ? "dashed" : "solid",
						...(l.tone && Object.hasOwn(tones, l.tone) ? { color: tones[l.tone] } : {}),
					},
					label: {
						position: "insideEndTop",
						formatter: () => l.label ?? write(l),
						color: t.textSecondary,
						fontFamily: t.fontSans,
						fontSize: 11,
					},
				})),
			},
		});
		const right = lines.filter(onRight);
		const left = lines.filter((l) => !onRight(l));
		const carriers = [
			...(left.length ? [carrier(left, {})] : []),
			...(right.length ? [carrier(right, { [horizontal ? "xAxisIndex" : "yAxisIndex"]: 1 })] : []),
		];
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
				series: [...option.series, ...carriers],
			} as EChartsOption,
			notes: lines.map(
				(l) => `${msg().charts.referenceLine}: ${l.label ? `${l.label}, ` : ""}${write(l)}`
			),
		};
	};
}
