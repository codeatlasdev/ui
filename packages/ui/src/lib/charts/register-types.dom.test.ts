import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import echarts from "./echarts.js";

const charts = recordCharts();

// ECharts copies its layout handlers at `init`: a type registered later never reaches that instance.
describe("a chart whose data arrives later", () => {
	it("starts only once an option names a series", async () => {
		const view = render(BarChart, { categories: [], series: [], loading: true });
		// A frame is long after the already loaded `echarts.js` resolves.
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(echarts.init).not.toHaveBeenCalled();
		await view.rerender({ categories: ["a"], series: [{ name: "s", data: [1] }], loading: false });
		expect(((await charts.last()) as any).series).toHaveLength(1);
	});
});
