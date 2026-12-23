// ─── `onselect` of BarChart and LineChart (#2379): one button per datum, and points a line can be clicked on ──
import type { EChartsOption } from "echarts";
import type { CartesianSeries, ChartSelection } from "../types.js";

export interface ChartPick {
	label: string;
	select: () => void;
}

export function selection(
	option: EChartsOption,
	series: CartesianSeries[],
	categories: string[],
	write: (s: CartesianSeries) => (v: number, index: number) => string,
	onselect: (selection: ChartSelection) => void
) {
	const skipped = new Set(series.filter((s) => s.selectable === false).map((s) => s.name));
	const picks: ChartPick[] = series
		.filter((s) => !skipped.has(s.name))
		.flatMap((s) => {
			const format = write(s);
			return s.data.flatMap((d, index) => {
				if (d === null) return [];
				const value = Array.isArray(d)
					? `${format(d[0], index)} – ${format(d[1], index)}`
					: format(d, index);
				const name = series.length > 1 ? `, ${s.name}` : "";
				return {
					label: `${categories[index]}${name}: ${value}`,
					select: () => onselect({ index, series: s.name }),
				};
			});
		});
	const dotted = new Set(series.filter((s) => s.dots).map((s) => s.name));
	const rows = (option.series as Record<string, unknown>[]).map((s) => {
		if (skipped.has(s.name as string)) return { ...s, cursor: "default" };
		// A line has nothing under the pointer until its points are drawn.
		if (s.type !== "line") return s;
		const size = s.symbolSize;
		// `dots` keeps its size; the other points get the small one.
		if (dotted.has(s.name as string) && typeof size === "function")
			return { ...s, symbolSize: (v: unknown, p: unknown) => size(v, p) || 5 };
		return s.showSymbol === false || typeof size === "function"
			? { ...s, showSymbol: true, symbolSize: 5 }
			: s;
	});
	return {
		option: { ...option, series: rows as EChartsOption["series"] },
		picks,
		ondatum: (index: number, name?: string) => {
			if (!name || !skipped.has(name)) onselect({ index, series: name });
		},
	};
}
