// ─── The data of a drawn option as a table, for assistive technology ──────────────────────────────────
import type { EChartsOption } from "echarts";
import type { ChartTable } from "./types.js";

type Write = (value: any, index: number) => string;

/** A hidden table is rebuilt on every update: a long series reads its first rows. */
const CAP = 200;

/** Categories (or slices, or radar indicators) by series, each value written as its tooltip writes it. */
export function chartTable(option: EChartsOption, name: string): ChartTable {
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
	const axis = [o.xAxis, o.yAxis].find((a) => a?.type === "category");
	if (!axis) {
		return {
			head: [name, name],
			total: all[0]?.data?.length ?? 0,
			rows: (all[0]?.data ?? [])
				.slice(0, CAP)
				.map((d: any, i: number) => [d.name, cell(d.value, i, write(all[0]))]),
		};
	}
	// A silent series only draws: the floor of a band, the carrier of the reference lines.
	const series = all.filter((s) => !s.silent);
	const title = axis.axisPointer?.label?.formatter;
	return {
		head: [name, ...series.map((s) => s.name)],
		total: axis.data.length,
		rows: axis.data
			.slice(0, CAP)
			.map((category: string, i: number) => [
				title ? title({ value: category, seriesData: [{ dataIndex: i }] }) : category,
				...series.map((s) => cell(s.data[i], i, write(s))),
			]),
	};
}
