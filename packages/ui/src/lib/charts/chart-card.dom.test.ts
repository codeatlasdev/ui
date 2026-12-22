import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ChartCardChart from "./ChartCardChart.test.svelte";

const charts = recordCharts();

describe("a chart in a ChartCard (#2328)", () => {
	it("has one legend: the card's", async () => {
		const { container } = render(ChartCardChart);
		const option = await charts.last();
		expect(container.querySelectorAll(".ca-chart-card__legend")).toHaveLength(1);
		expect(option.legend.show).toBe(false);
		expect(option.grid.bottom).toBe(8);
	});

	it("keeps the chart's legend when the card shows none", async () => {
		render(ChartCardChart, { legend: false });
		expect((await charts.last()).legend.show).toBe(true);
	});

	it("says its description under the title, outside the body", async () => {
		const { container, getByText } = render(ChartCardChart, { description: "Last 30 days" });
		const text = getByText("Last 30 days");
		expect(text.closest(".ca-chart-card__body")).toBeNull();
		expect(text.previousElementSibling?.classList.contains("ca-card__header")).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
