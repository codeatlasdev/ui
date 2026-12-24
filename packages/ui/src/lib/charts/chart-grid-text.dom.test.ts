import { describe, expect, it, spyOn } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ChartCardChart from "./ChartCardChart.test.svelte";
import ChartCanvas from "./ChartHost.svelte";
import GaugeChart from "./GaugeChart.svelte";
import HeatmapChart from "./HeatmapChart.svelte";
import LineChart from "./LineChart.svelte";
import ScatterChart from "./ScatterChart.svelte";
import Sparkline from "./Sparkline.svelte";

const seen = recordCharts();
const rows = (c: HTMLElement) =>
	[...c.querySelectorAll("table tr")].map((tr) => [...tr.children].map((cell) => cell.textContent));

describe("canvas charts give their data as text (#2580)", () => {
	it("matrix heatmap: one row per y, one column per x", async () => {
		const { container, getByRole } = render(HeatmapChart, {
			label: "Visits",
			variant: "matrix",
			xCategories: ["Mon", "Tue"],
			yCategories: ["AM", "PM"],
			matrixData: [
				[0, 0, 4],
				[1, 1, 7],
			],
			tooltipFormatter: (v: number) => `${v} v`,
		});
		expect(getByRole("img", { name: "Visits" })).not.toBeNull();
		expect(rows(container)).toEqual([
			["Visits", "Mon", "Tue"],
			["AM", "4 v", ""],
			["PM", "", "7 v"],
		]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("calendar heatmap: one row per day", () => {
		const { container } = render(HeatmapChart, {
			label: "Commits",
			variant: "calendar",
			range: ["2026-01-01", "2026-01-31"],
			data: [["2026-01-02", 3]],
		});
		expect(rows(container)).toEqual([
			["Commits", "Value"],
			["2026-01-02", "3"],
		]);
	});

	it("scatter: one row per point, with the series", async () => {
		const { container } = render(ScatterChart, {
			label: "Deals",
			xName: "Days",
			yName: "Value",
			yFormatter: (v: number) => `$${v}`,
			series: [{ name: "Won", data: [[2, 30]] }],
		});
		expect(rows(container)).toEqual([
			["Deals", "Days", "Value"],
			["Won", "2", "$30"],
		]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("gauge and sparkline: named, with their values", () => {
		const gauge = render(GaugeChart, { label: "Health", value: 72 });
		expect(gauge.getByRole("img", { name: "Health" })).not.toBeNull();
		expect(rows(gauge.container)[1]).toEqual(["Health", "72"]);
		const line = render(Sparkline, { "aria-label": "Sales", data: [1, 2, 3, 4] });
		expect(
			rows(line.container)
				.slice(1)
				.map((r) => r[1])
		).toEqual(["1", "2", "3", "4"]);
	});

	it("warns in dev about a chart with no label", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		render(LineChart, {
			categories: ["a", "b"],
			series: [{ name: "unnamed probe", data: [1, 2] }],
		});
		expect(warn.mock.calls.flat().join(" ")).toContain("label");
		warn.mockRestore();
	});
});

describe("ChartCanvas from ./charts (#2435)", () => {
	it("themes an option of your own and reads its data", async () => {
		const { getByRole, container } = render(ChartCanvas, {
			label: "Forecast",
			option: { series: [{ type: "pie", data: [{ name: "Pix", value: 3 }] }] },
		});
		await seen.last();
		expect(getByRole("img", { name: "Forecast" })).not.toBeNull();
		expect(rows(container)[1]).toEqual(["Pix", "3"]);
	});

	it("takes its name from the ChartCard around it", () => {
		const { getByRole } = render(ChartCardChart);
		expect(getByRole("img", { name: "Sales" })).not.toBeNull();
	});
});
