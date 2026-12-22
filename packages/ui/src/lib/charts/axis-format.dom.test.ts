import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";

const charts = recordCharts();
const draw = async (component: any, props: Record<string, unknown>) => {
	render(component, { categories: ["2026-01-01"], ...props } as any);
	return charts.last();
};
const series = [{ name: "Score", data: [3] }];

describe("value axis and tooltip text (#2380)", () => {
	it("fixes the domain and the step of the value axis, lying down too", async () => {
		const o = await draw(LineChart, { series, yMin: 1, yMax: 5, yStep: 1 });
		expect(o.yAxis).toMatchObject({ min: 1, max: 5, interval: 1 });
		document.body.replaceChildren();
		charts.reset();
		const flat = await draw(BarChart, { series, horizontal: true, yMax: 5 });
		expect(flat.xAxis.max).toBe(5);
		expect(flat.yAxis.max).toBeUndefined();
	});

	it("writes each series in its own format, bands too", async () => {
		const o = await draw(BarChart, {
			series: [
				{ name: "Revenue", data: [3], format: (v: number) => `$${v}` },
				{ name: "Share", data: [3], type: "line", format: (v: number) => `${v}%` },
				{ name: "Range", data: [[1, 2]], format: (v: number) => `${v}h` },
			],
		});
		const write = (i: number, v = 3) => o.series[i].tooltip.valueFormatter(v, 0);
		expect([write(0), write(1), write(3)]).toEqual(["$3", "3%", "1h – 2h"]);
	});

	it("titles the tooltip with titleFormatter", async () => {
		const o = await draw(LineChart, { series, titleFormatter: (d: string) => `Day ${d}` });
		expect(o.xAxis.axisPointer.label.formatter({ value: "2026-01-01" })).toBe("Day 2026-01-01");
	});
});
