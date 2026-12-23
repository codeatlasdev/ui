import { describe, expect, it, mock } from "bun:test";
import { drawChart, recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { formatCurrency, formatDate } from "../utils/format.js";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";

const charts = recordCharts();
const rowsOf = (c: HTMLElement) =>
	[...c.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((cell) => cell.textContent));
const draw = (component: any, props: Record<string, unknown>) =>
	drawChart(charts, component, props);

describe("per-series presentation (#2729)", () => {
	it("sets bar width, corner radius and opacity", async () => {
		const { option } = await draw(BarChart, {
			series: [{ name: "s", data: [1, -2], barWidth: 12, radius: 3, opacity: 0.45 }],
		});
		const [s] = option.series;
		expect([s.barMaxWidth, s.itemStyle.opacity, s.itemStyle.borderRadius]).toEqual([
			12,
			0.45,
			[3, 3, 0, 0],
		]);
		expect(s.data[1].itemStyle.borderRadius).toEqual([0, 0, 3, 3]);
	});

	it("sets stroke, dash pattern, step position, dot size and fill opacity", async () => {
		const { option } = await draw(LineChart, {
			series: [
				{
					name: "s",
					data: [1, 2],
					strokeWidth: 1.5,
					dashed: [6, 4],
					curve: "step-end",
					dots: true,
					dotSize: 10,
				},
				{ name: "t", data: [1, 2], area: true, opacity: 0.1, curve: "step-start" },
			],
		});
		const [s, t] = option.series;
		expect([s.lineStyle.width, s.lineStyle.type, s.step]).toEqual([1.5, [6, 4], "end"]);
		expect(s.symbolSize(0, { dataIndex: 0 })).toBe(10);
		expect([t.step, t.areaStyle.opacity]).toEqual(["start", 0.1]);
	});

	it("leaves a series out of selection with `selectable: false`", async () => {
		const onselect = mock();
		const { container } = await draw(BarChart, {
			onselect,
			series: [
				{ name: "open", data: [1, 2] },
				{ name: "closed", data: [3, 4], selectable: false },
			],
		});
		expect(container.querySelectorAll("button")).toHaveLength(2);
		charts.fire("click", { componentType: "series", dataIndex: 0, seriesName: "closed" });
		expect(onselect).not.toHaveBeenCalled();
		charts.fire("click", { componentType: "series", dataIndex: 1, seriesName: "open" });
		expect(onselect).toHaveBeenCalledWith({ index: 1, series: "open" });
	});

	it("gives rowFormat and rowTitle the row, also with repeated categories", async () => {
		const names = ["Alpha", "Beta"];
		const { container } = await draw(BarChart, {
			categories: ["T", "T"],
			rowTitle: (_: string, i: number) => names[i],
			series: [
				{ name: "s", data: [1, 2], rowFormat: (v: number, i: number) => `${v}@${i}` },
				{
					name: "band",
					data: [
						[1, 2],
						[3, 4],
					],
					rowFormat: (v: number, i: number) => `${v}/${i}`,
				},
			],
		});
		expect(rowsOf(container)).toEqual([
			["Alpha", "1@0", "1/0 – 2/0"],
			["Beta", "2@1", "3/1 – 4/1"],
		]);
	});

	it("keeps passing format and titleFormatter one argument", async () => {
		const { container } = await draw(BarChart, {
			categories: ["2026-01-02"],
			titleFormatter: formatDate,
			onselect: () => {},
			series: [
				{ name: "money", data: [3], format: formatCurrency },
				{ name: "band", data: [[1, 2]], format: formatCurrency },
			],
		});
		expect(rowsOf(container)).toEqual([["Jan 2, 2026", "$3.00", "$1.00 – $2.00"]]);
		expect(container.querySelector("button")?.textContent?.trim()).toContain("money: $3.00");
	});

	it("never ticks halves on whole numbers", async () => {
		expect(
			(await draw(BarChart, { series: [{ name: "s", data: [0, 1] }] })).option.yAxis.minInterval
		).toBe(1);
		expect(
			(await draw(BarChart, { series: [{ name: "s", data: [0.5, 1] }] })).option.yAxis.minInterval
		).toBeUndefined();
	});

	it("colours a reference line by tone, with no text for an empty label", async () => {
		const { option } = await draw(LineChart, {
			series: [{ name: "s", data: [1, 2] }],
			referenceLines: [
				{ axis: "y", value: 0, tone: "subtle", label: "" },
				{ axis: "y", value: 1, tone: "brand" },
			],
		});
		const [zero, brand] = option.series.find((s: any) => s.markLine).markLine.data;
		expect(zero.label.formatter()).toBe("");
		expect(zero.lineStyle.color).not.toBe(brand.lineStyle.color);
		expect(brand.lineStyle.color).toBeDefined();
	});
});

describe("value axis labels (#2729)", () => {
	it("drops a tick label rather than printing it over its neighbour", async () => {
		const series = [{ name: "s", data: [9_000_000] }];
		const flat = (await draw(BarChart, { horizontal: true, series })).option;
		expect(flat.xAxis.axisLabel.hideOverlap).toBe(true);
		expect((await draw(BarChart, { series })).option.yAxis.axisLabel.hideOverlap).toBe(true);
	});
});

describe("band fill (#2729)", () => {
	it("takes `opacity`", async () => {
		const { option } = await draw(LineChart, {
			series: [
				{
					name: "s",
					data: [
						[1, 2],
						[2, 3],
					],
					opacity: 0.14,
				},
			],
		});
		expect(option.series.find((s: any) => s.areaStyle).areaStyle.opacity).toBe(0.14);
	});
});

describe("bar width in a stack (#2729)", () => {
	it("applies to the whole stack, whichever series names it", async () => {
		const { option } = await draw(BarChart, {
			stacked: true,
			series: [
				{ name: "a", data: [1, 2], barWidth: 12 },
				{ name: "b", data: [1, 2] },
			],
		});
		expect(option.series.map((s: any) => s.barMaxWidth)).toEqual([12, 12]);
	});
});
