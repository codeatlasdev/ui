import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import {
	allByRole,
	checkA11y,
	click,
	render,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";
import PieChart from "./PieChart.svelte";

const charts = recordCharts();
const draw = async (component: any, props: Record<string, unknown>) => {
	const picked: unknown[] = [];
	const view = render(component, { ...props, onselect: (s: unknown) => picked.push(s) } as any);
	return { ...view, picked, option: await charts.last() };
};
const categories = ["Jan", "Feb"];

describe("selecting a datum (#2379)", () => {
	it("a click on a bar reports its index and series", async () => {
		const { picked } = await draw(BarChart, { categories, series: [{ name: "S", data: [1, 2] }] });
		charts.fire("click", { componentType: "series", dataIndex: 1, seriesName: "S" });
		expect(picked).toEqual([{ index: 1, series: "S" }]);
	});

	it("the same from the keyboard: buttons with one tab stop, gaps left out", async () => {
		const { container, picked } = await draw(BarChart, {
			categories,
			series: [{ name: "S", data: [1, null], format: (v: number) => `$${v}` }],
		});
		const buttons = allByRole(container, "button");
		expect(buttons.map((b) => b.textContent)).toEqual(["Jan: $1"]);
		await click(buttons[0]);
		expect(picked).toEqual([{ index: 0, series: "S" }]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a line shows its points so they can be clicked", async () => {
		const { option } = await draw(LineChart, { categories, series: [{ name: "S", data: [1, 2] }] });
		expect(option.series[0].showSymbol).toBe(true);
	});

	it("a slice, by click and by button", async () => {
		const { container, picked } = await draw(PieChart, { data: [{ name: "Late", value: 4 }] });
		charts.fire("click", { componentType: "series", dataIndex: 0, seriesName: "" });
		await click(allByRole(container, "button")[0]);
		expect(picked).toEqual([{ index: 0 }, { index: 0 }]);
	});

	it("paints a colour per slice and per bar", async () => {
		const pie = await draw(PieChart, { data: [{ name: "Late", value: 4, color: "#dc2626" }] });
		expect(pie.option.series[0].data[0].itemStyle.color).toBe("#dc2626");
		document.body.replaceChildren();
		charts.reset();
		const bar = await draw(BarChart, {
			categories,
			series: [{ name: "S", data: [1, 2], colors: [undefined, "#16a34a"] }],
		});
		expect(bar.option.series[0].data[1].itemStyle.color).toBe("#16a34a");
		expect(bar.option.series[0].data[0]).toBe(1);
	});
});
