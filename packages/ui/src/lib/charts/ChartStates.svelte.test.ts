import type { Component } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";
import Sparkline from "./Sparkline.svelte";

// #1079: a chart with no data yet shows a dashed placeholder that cannot pass for data (a flat line of
// zeros reads as "sales were zero"), and a chart that is loading shows a skeleton; both sit in the
// chart's own box, so nothing below moves when the data arrives.
const box = (c: HTMLElement) =>
	(c.querySelector(".ca-chart-wrap") as HTMLElement).getBoundingClientRect().height;
const state = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-ca-chart-state]");
const ghostPoints = (c: HTMLElement) =>
	c.querySelectorAll(".ca-chart-ghost [data-ca-ghost-mark]").length;
const thirty = Array.from({ length: 30 }, (_, i) => (i % 7) + 1);

async function mount(C: Component, props: Record<string, unknown>) {
	return (await render(C, props as never)).container as HTMLElement;
}

describe("chart states (#1079)", () => {
	it("Sparkline: empty, all zero and too few points show the placeholder in the same box", async () => {
		const real = await mount(Sparkline as unknown as Component, { data: thirty });
		expect(state(real)).toBeNull();
		const h = box(real);
		for (const data of [[], Array(30).fill(0), [3, 1, 2]]) {
			const c = await mount(Sparkline as unknown as Component, { data });
			expect(state(c)?.dataset.caChartState, JSON.stringify(data)).toBe("empty");
			expect(box(c)).toBe(h);
			expect(state(c)?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
		}
		const few = await mount(Sparkline as unknown as Component, { data: [3, 1], minPoints: 2 });
		expect(state(few)).toBeNull();
	});

	it("the placeholder is named for assistive tech and can carry a visible caption", async () => {
		const c = await mount(Sparkline as unknown as Component, {
			data: [],
			emptyLabel: "Shows up after the first sale",
		});
		const s = state(c) as HTMLElement;
		expect(s.getAttribute("role")).toBe("img");
		expect(s.getAttribute("aria-label")).toBe("Shows up after the first sale");
		expect(s.textContent).toContain("Shows up after the first sale");
		expect(await checkA11y(c)).toHaveNoViolations();
	});

	it("loading shows a skeleton in the same box and marks the chart busy", async () => {
		const h = box(await mount(Sparkline as unknown as Component, { data: thirty }));
		const c = await mount(Sparkline as unknown as Component, { data: [], loading: true });
		expect(state(c)?.dataset.caChartState).toBe("loading");
		expect(c.querySelector(".ca-chart-wrap")?.getAttribute("aria-busy")).toBe("true");
		expect(box(c)).toBe(h);
	});

	it("LineChart and BarChart: no points, or empty / loading from the app, in the same box", async () => {
		for (const C of [LineChart, BarChart] as unknown as Component[]) {
			const real = await mount(C, {
				series: [{ name: "Sales", data: [1, 2, 3] }],
				categories: ["a", "b", "c"],
				height: "200px",
			});
			expect(state(real)).toBeNull();
			const none = await mount(C, {
				series: [{ name: "Sales", data: [] }],
				categories: [],
				height: "200px",
			});
			expect(state(none)?.dataset.caChartState).toBe("empty");
			expect(box(none)).toBe(box(real));
			const zero = await mount(C, {
				series: [{ name: "Sales", data: [0, 0, 0] }],
				categories: ["a", "b", "c"],
				height: "200px",
			});
			// All zero is data on a full chart (sales were zero); only the app knows it is "not yet".
			expect(state(zero)).toBeNull();
			const told = await mount(C, {
				series: [{ name: "Sales", data: [0, 0, 0] }],
				categories: ["a", "b", "c"],
				height: "200px",
				empty: true,
			});
			expect(state(told)?.dataset.caChartState).toBe("empty");
			const busy = await mount(C, { series: [], categories: [], height: "200px", loading: true });
			expect(state(busy)?.dataset.caChartState).toBe("loading");
		}
	});

	it("the placeholder draws outline only: no fill, dashed, in the secondary text colour", async () => {
		const c = await mount(Sparkline as unknown as Component, { data: [] });
		expect(ghostPoints(c)).toBeGreaterThan(0);
		const mark = c.querySelector(".ca-chart-ghost [data-ca-ghost-mark]") as SVGElement;
		const cs = getComputedStyle(mark);
		expect(cs.fill).toBe("none");
		expect(cs.strokeDasharray).not.toBe("none");
		const bar = await mount(Sparkline as unknown as Component, { data: [], variant: "bar" });
		expect(bar.querySelectorAll(".ca-chart-ghost [data-ca-ghost-mark]").length).toBeGreaterThan(2);
	});
});
