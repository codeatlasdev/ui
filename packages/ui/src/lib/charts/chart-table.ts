// ─── The data of a drawn option as a table, for assistive technology ──────────────────────────────────
import type { EChartsOption } from "echarts";
import type { ChartTable } from "./types.js";

type Write = (value: any, index: number) => string;

/** A hidden table is rebuilt on every update: a long series reads its first rows. */
const CAP = 200;

/** Words the table cannot read from the option. */
export interface ChartTableWords {
	value: string;
	size: string;
}

/** Categories (or slices, or radar indicators) by series, each value written as its tooltip writes it. */
export function chartTable(
	option: EChartsOption,
	name: string,
	words: ChartTableWords
): ChartTable {
	const o = option as Record<string, any>;
	const all: any[] = [o.series].flat();
	const text = (value: unknown) => String(value);
	const write = (series: any): Write =>
		series.tooltip?.valueFormatter ?? o.tooltip?.valueFormatter ?? text;
	const cell = (value: any, i: number, format: Write) => {
		const v =
			value !== null && typeof value === "object" && !Array.isArray(value) ? value.value : value;
		return v === null || v === undefined ? "" : format(v, i);
	};

	if (o.radar) {
		const data: any[] = all[0]?.data ?? [];
		return {
			head: [name, ...data.map((d) => d.name)],
			total: o.radar.indicator.length,
			rows: o.radar.indicator
				.slice(0, CAP)
				.map((axis: any, i: number) => [
					axis.name,
					...data.map((d) => cell(d.value[i], i, write(all[0]))),
				]),
		};
	}
	const first = all[0];
	// A matrix heatmap: the grid it draws, one row per y category.
	if (first?.type === "heatmap" && o.xAxis?.type === "category" && o.yAxis?.type === "category") {
		const columns: string[] = o.xAxis.data;
		const at = new Map<string, unknown>(first.data.map((d: any[]) => [`${d[0]},${d[1]}`, d[2]]));
		return {
			head: [name, ...columns],
			total: o.yAxis.data.length,
			rows: o.yAxis.data
				.slice(0, CAP)
				.map((row: string, y: number) => [
					row,
					...columns.map((_, x) => cell(at.get(`${x},${y}`), x, write(first))),
				]),
		};
	}
	// Points on two value axes: one row each, with the series that owns it.
	if (first?.type === "scatter" && o.xAxis?.type === "value") {
		const points = all.flatMap((s) => (s.data ?? []).map((p: number[]) => [s.name, ...p]));
		const fx: Write = o.xAxis.axisLabel?.formatter ?? text;
		const fy: Write = o.yAxis?.axisLabel?.formatter ?? text;
		const sized = points.some((p) => p.length > 3);
		return {
			head: [name, o.xAxis.name ?? "x", o.yAxis?.name ?? "y", ...(sized ? [words.size] : [])],
			total: points.length,
			rows: points
				.slice(0, CAP)
				.map(([series, x, y, z], i) => [
					series,
					cell(x, i, fx),
					cell(y, i, fy),
					...(sized ? [cell(z, i, text)] : []),
				]),
		};
	}
	const axis = [o.xAxis, o.yAxis].find((a) => a?.type === "category");
	if (!axis) {
		// Slices are named; a calendar heatmap is `[day, value]` pairs.
		const pairs = Array.isArray(first?.data?.[0]);
		return {
			head: [name, pairs ? words.value : name],
			total: first?.data?.length ?? 0,
			rows: (first?.data ?? []).slice(0, CAP).map((d: any, i: number) => {
				const [label, value] = pairs ? d : [d.name, d.value];
				return [label, cell(value, i, write(first))];
			}),
		};
	}
	// A silent series only draws: the floor of a band, the carrier of the reference lines.
	const series = all.filter((s) => !s.silent);
	const title = axis.axisPointer?.label?.formatter;
	return {
		head: [name, ...series.map((s) => s.name || words.value)],
		total: axis.data.length,
		rows: axis.data
			.slice(0, CAP)
			.map((category: string, i: number) => [
				title ? title({ value: category, seriesData: [{ dataIndex: i }] }) : category,
				...series.map((s) => cell(s.data?.[i], i, write(s))),
			]),
	};
}
