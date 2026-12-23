import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";

const charts = recordCharts();
const categories = ["Jan", "Feb"];
const series = [{ name: "Sales", data: [10, 20] }];
const lines = [
	{ axis: "y", value: 80, label: "Target", dashed: true },
	{ axis: "x", value: "Feb", label: "Today" },
];
const draw = async (component: any, props: Record<string, unknown>) => {
	charts.reset();
	const view = render(component, { categories, series, ...props } as any);
	return { ...view, option: await charts.last() };
};
const marked = (o: any) => o.series.find((s: any) => s.markLine);

describe("chart reference lines (#2378)", () => {
	it("draws a labelled y and x line in theme colours, and says both in text", async () => {
		const { option, container } = await draw(LineChart, {
			referenceLines: lines,
			valueFormatter: (v: number) => `$${v}`,
		});
		const { markLine, data } = marked(option);
		const [y, x] = markLine.data;
		expect([y.yAxis, y.label.formatter(), y.lineStyle.type]).toEqual([80, "Target", "dashed"]);
		expect([x.xAxis, x.label.formatter(), x.lineStyle.type]).toEqual(["Feb", "Today", "solid"]);
		expect(markLine.lineStyle.color).toBe(option.legend.textStyle.color);
		// The value stretches the axis: a target over the data still shows.
		expect(data).toEqual([["Jan", 80]]);
		expect(option.legend.show).toBe(false);
		expect(option.legend.data).toEqual(["Sales"]);
		expect([...container.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
			"Reference line: Target, $80",
			"Reference line: Today, Feb",
		]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("leaves room for the label of a line on the edge of the plot (#2378)", async () => {
		const up = (await draw(LineChart, { referenceLines: lines })).option.grid;
		const flat = (await draw(BarChart, { horizontal: true, referenceLines: lines })).option.grid;
		const plain = (await draw(LineChart, {})).option.grid;
		expect(up.top).toBeGreaterThanOrEqual(20);
		expect(flat.right).toBeGreaterThanOrEqual(20);
		expect(up.right).toBe(plain.right);
		expect(flat.top).toBe(plain.top);
	});

	it("turns with a horizontal bar chart", async () => {
		const { option } = await draw(BarChart, { horizontal: true, referenceLines: lines });
		const { markLine, data } = marked(option);
		expect([markLine.data[0].xAxis, markLine.data[1].yAxis]).toEqual([80, "Feb"]);
		expect(data).toEqual([[80, "Jan"]]);
	});
});
