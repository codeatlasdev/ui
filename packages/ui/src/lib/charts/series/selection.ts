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
	write: (s: CartesianSeries) => (v: number) => string,
	onselect: (selection: ChartSelection) => void
) {
	const picks: ChartPick[] = series.flatMap((s) => {
		const format = write(s);
		return s.data.flatMap((d, index) => {
			if (d === null) return [];
			const value = Array.isArray(d) ? `${format(d[0])} – ${format(d[1])}` : format(d);
			const name = series.length > 1 ? `, ${s.name}` : "";
			return {
				label: `${categories[index]}${name}: ${value}`,
				select: () => onselect({ index, series: s.name }),
			};
		});
	});
	const rows = (option.series as Record<string, unknown>[]).map((s) =>
		// A line has nothing under the pointer until its points are drawn.
		s.type === "line" && (s.showSymbol === false || typeof s.symbolSize === "function")
			? { ...s, showSymbol: true, symbolSize: 5 }
			: s
	);
	return {
		option: { ...option, series: rows as EChartsOption["series"] },
		picks,
		ondatum: (index: number, name?: string) => onselect({ index, series: name }),
	};
}
