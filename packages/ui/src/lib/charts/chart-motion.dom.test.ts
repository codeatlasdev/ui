import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { colorScheme } from "../stores/color-scheme.svelte.ts";
import { reducedMotion } from "../stores/reduced-motion.svelte.ts";
import BarChart from "./BarChart.svelte";
import FunnelChart from "./FunnelChart.svelte";
import GaugeChart from "./GaugeChart.svelte";

const charts = recordCharts();
const draw = async (component: any, props: Record<string, unknown>) => {
	render(component, props as any);
	return charts.last();
};
const bars = { categories: ["a"], series: [{ name: "S", data: [1] }] };
/** A media query the test can flip; the store's listener is detached first so it attaches to this one. */
const media = (matches: boolean) => {
	reducedMotion.init()();
	const query = Object.assign(new EventTarget(), { matches }) as unknown as MediaQueryList;
	return { query, spy: spyOn(window, "matchMedia").mockImplementation(() => query) };
};

describe("chart motion (#2381)", () => {
	let spy: { mockRestore(): void } | undefined;
	afterEach(() => {
		reducedMotion.init()();
		spy?.mockRestore();
		reducedMotion.init()();
	});

	it("follows prefers-reduced-motion on a mounted chart", async () => {
		const m = media(false);
		spy = m.spy;
		expect((await draw(BarChart, bars)).animation).toBe(true);
		m.query.dispatchEvent(Object.assign(new Event("change"), { matches: true }));
		await charts.last((o) => o.animation === false);
	});

	it("repaints still when only the theme turned, and moves again with new data", async () => {
		const view = render(BarChart, bars);
		expect((await charts.last()).animation).toBe(true);
		charts.reset();
		colorScheme.setPreference(colorScheme.isDark ? "light" : "dark");
		expect((await charts.last()).animation).toBe(false);
		charts.reset();
		await view.rerender({ ...bars, series: [{ name: "S", data: [2] }] });
		expect((await charts.last()).animation).toBe(true);
	});

	it("draws still with animate={false}, in every family", async () => {
		expect((await draw(BarChart, { ...bars, animate: false })).animation).toBe(false);
		document.body.replaceChildren();
		charts.reset();
		const stages = [{ name: "Visits", value: 1 }];
		expect((await draw(FunnelChart, { data: stages, animate: false })).animation).toBe(false);
	});

	it("GaugeChart animated={false} stops the needle too", async () => {
		const option = await draw(GaugeChart, { value: 1, animated: false });
		expect(option.animation).toBe(false);
	});
});
