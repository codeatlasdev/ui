import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import PieChart from "./PieChart.svelte";

const charts = recordCharts();
const rows = (c: HTMLElement) =>
	[...c.querySelectorAll("table tr")].map((tr) => [...tr.children].map((cell) => cell.textContent));

describe("chart text alternative", () => {
	it("names the picture and writes every series with its own format", async () => {
		charts.reset();
		const { container, getByRole } = render(BarChart, {
			label: "Sales",
			categories: ["Jan", "Feb"],
			valueFormatter: (v: number) => `$${v}`,
			series: [
				{ name: "Sold", data: [1, null] },
				{
					name: "Rate",
					data: [
						[2, 3],
						[4, 5],
					],
					format: (v: number) => `${v}%`,
				},
			],
		});
		await charts.last();
		expect(getByRole("img", { name: "Sales" })).not.toBeNull();
		expect(rows(container)).toEqual([
			["Sales", "Sold", "Rate"],
			["Jan", "$1", "2% – 3%"],
			["Feb", "", "4% – 5%"],
		]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("writes the slices of a pie", async () => {
		const { container } = render(PieChart, {
			label: "Mix",
			data: [{ name: "Pix", value: 3 }],
			valueFormatter: (v: number) => `$${v}`,
		});
		expect(rows(container)).toEqual([
			["Mix", "Mix"],
			["Pix", "$3"],
		]);
	});
});
