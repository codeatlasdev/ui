import { describe, expect, it } from "bun:test";
import { drawChart, recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";
import RadarChart from "./RadarChart.svelte";

const charts = recordCharts();
const draw = (component: any, props: Record<string, unknown>) =>
	drawChart(charts, component, props);
const pareto = [
	{ name: "Sold", data: [10, 20] },
	{ name: "Share", data: [40, 100], type: "line", axis: "right" },
];

describe("what a dashboard chart needs (#2645)", () => {
	it("bounds the right axis and draws a reference line on it", async () => {
		const { option, container } = await draw(BarChart, {
			series: pareto,
			rightMin: 0,
			rightMax: 100,
			rightValueFormatter: (v: number) => `${v}%`,
			referenceLines: [{ axis: "y", value: 80, side: "right" }],
		});
		expect([option.yAxis[1].min, option.yAxis[1].max]).toEqual([0, 100]);
		const carrier = option.series.find((s: any) => s.markLine);
		expect([carrier.yAxisIndex, carrier.markLine.data[0].yAxis]).toEqual([1, 80]);
		expect(carrier.markLine.data[0].label.formatter()).toBe("80%");
		expect(container.textContent).toContain("Reference line: 80%");
	});

	it("hides the category labels", async () => {
		const { option } = await draw(BarChart, { series: [pareto[0]], hideCategories: true });
		expect(option.xAxis.show).toBe(false);
	});

	it("marks only the points `dots` picks", async () => {
		const { option } = await draw(LineChart, {
			series: [{ name: "F", data: [1, 2], dots: [false, true] }],
		});
		const [s] = option.series;
		expect(s.showSymbol).toBe(true);
		expect([0, 1].map((dataIndex) => s.symbolSize(0, { dataIndex }) > 0)).toEqual([false, true]);
	});

	it("keeps the marked size when `onselect` draws the other points", async () => {
		const { option } = await draw(LineChart, {
			onselect: () => {},
			series: [{ name: "F", data: [1, 2], dots: [false, true], dotSize: 10 }],
		});
		const [s] = option.series;
		expect([0, 1].map((dataIndex) => s.symbolSize(0, { dataIndex }))).toEqual([5, 10]);
	});

	it("draws a dashed radar series", async () => {
		const { option } = await draw(RadarChart, {
			indicators: [{ name: "x", max: 10 }],
			series: [{ name: "Before", values: [3], dashed: true }],
		});
		expect(option.series[0].data[0].lineStyle.type).toBe("dashed");
	});
});
