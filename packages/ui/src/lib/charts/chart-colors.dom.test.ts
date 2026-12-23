import { afterEach, describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { colorScheme } from "../stores/color-scheme.svelte.ts";
import BarChart from "./BarChart.svelte";
import ChartCard from "./ChartCard.svelte";
import LineChart from "./LineChart.svelte";

const charts = recordCharts();
const root = document.documentElement;
// happy-dom does not inherit custom properties: declare them where the chart reads them, its own element.
const onChart = (css: string) => {
	const style = document.head.appendChild(document.createElement("style"));
	style.textContent = `.ca-chart-container { ${css} }`;
};
const series = (color?: string) => [{ name: "S", data: [1, 2], color }];

describe("chart colours (#2327)", () => {
	afterEach(() => {
		root.removeAttribute("style");
		document.head.replaceChildren();
		colorScheme.setPreset("amber");
	});

	it("paints a var() colour, and follows a theme change", async () => {
		onChart("--mine: #ff0000");
		render(BarChart, { categories: ["a", "b"], series: series("var(--mine)") });
		expect((await charts.last()).series[0].itemStyle.color).toBe("#ff0000");
		document.head.replaceChildren();
		onChart("--mine: #00ff00");
		colorScheme.setPreset("ocean");
		await charts.last((o) => o.series[0].itemStyle.color === "#00ff00");
		expect.assertions(1);
	});

	it("fills an area from a var() colour with a canvas colour", async () => {
		onChart("--mine: #ff0000");
		render(LineChart, { categories: ["a", "b"], series: series("var(--mine)"), area: true });
		const [line] = (await charts.last()).series;
		expect(line.lineStyle.color).toBe("#ff0000");
		expect(line.areaStyle.color.colorStops[0].color).toBe("rgba(255,0,0,0.28)");
	});

	it("gives a card dot the colour ECharts draws: a series with its own takes no palette slot", async () => {
		const { container } = render(ChartCard, {
			title: "Sales",
			series: [{ name: "A", color: "var(--mine)" }, { name: "B" }],
		});
		const dot = () => container.querySelectorAll<HTMLElement>(".ca-chart-card__dot")[1];
		await until(() => dot().getAttribute("style"));
		expect(dot().getAttribute("style")).toContain("#f59e0b");
	});

	it("takes the ramp from --ca-chart-N", async () => {
		root.style.setProperty("--ca-chart-2", "#123456");
		render(BarChart, {
			categories: ["a", "b"],
			series: [
				{ name: "A", data: [1] },
				{ name: "B", data: [2] },
			],
		});
		const o = await charts.last();
		expect(o.color[1]).toBe("#123456");
		expect(o.color[0]).toBe("#f59e0b");
	});
});
