import { afterEach, describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../i18n/state.svelte.js";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";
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
		// A table grows to its content whatever width it is given: the 1px box has to be around it.
		expect(container.querySelector("table")?.matches(".ca-sr-only > table")).toBe(true);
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

describe("chart axis text", () => {
	it("is written in the secondary text colour, not the disabled one", async () => {
		charts.reset();
		render(BarChart, {
			categories: ["a"],
			series: [
				{ name: "s", data: [1] },
				{ name: "t", data: [2] },
			],
		});
		const option: any = await charts.last();
		expect(option.xAxis.axisLabel.color).toBe(option.legend.textStyle.color);
	});
});

describe("chart legend and empty pie", () => {
	it("keeps the legend on one line instead of wrapping over the axis", async () => {
		charts.reset();
		render(BarChart, {
			categories: ["a"],
			series: [
				{ name: "s", data: [1] },
				{ name: "t", data: [2] },
			],
		});
		expect(((await charts.last()) as any).legend.type).toBe("scroll");
	});

	it("a pie with no slices says so instead of drawing an empty disc", () => {
		const screen = render(PieChart, { data: [] });
		expect(screen.getByRole("img", { name: "No data yet" })).not.toBeNull();
	});
});

describe("an empty donut", () => {
	it("does not print its centre over the empty state", () => {
		const { container } = render(PieChart, {
			donut: true,
			data: [],
			centerLabel: { value: "$0", label: "Total" },
		});
		expect(container.textContent).not.toContain("Total");
	});
});

describe("a long series in the text alternative", () => {
	afterEach(() => setLocale("en"));

	it("is capped at 200 rows, and the caption says how many of how many", async () => {
		const categories = Array.from({ length: 1250 }, (_, i) => `${i}`);
		const view = render(LineChart, {
			label: "Load",
			categories,
			series: [{ name: "s", data: categories.map(Number) }],
		});
		const caption = () => view.container.querySelector("caption")?.textContent;
		expect(view.container.querySelectorAll("tbody tr")).toHaveLength(200);
		expect(caption()).toBe("Load: first 200 of 1,250 rows");
		setLocale("pt-BR");
		await view.rerender({});
		expect(caption()).toBe("Load: primeiras 200 de 1.250 linhas");
	});
});
