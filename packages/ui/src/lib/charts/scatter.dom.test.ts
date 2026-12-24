import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ScatterChart from "./ScatterChart.svelte";

const charts = recordCharts();

describe("a scatter chart", () => {
	it("ends the last label of the x axis at the end of the axis, so the chart does not cut it", async () => {
		render(ScatterChart, {
			series: [
				{
					name: "a",
					data: [
						[1, 2],
						[15000, 4],
					],
				},
			],
		});
		const option = await charts.last();
		expect(option.xAxis).toMatchObject({ axisLabel: { alignMaxLabel: "right" } });
	});
});
