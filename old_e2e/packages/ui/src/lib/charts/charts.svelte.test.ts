import type { Component } from "svelte";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { colorScheme } from "../stores/color-scheme.svelte.js";
import BarChart from "./BarChart.svelte";
import echarts from "./echarts";
import GaugeChart from "./GaugeChart.svelte";
import HeatmapChart from "./HeatmapChart.svelte";
import LineChart from "./LineChart.svelte";
import PieChart from "./PieChart.svelte";
import RadarChart from "./RadarChart.svelte";
import ScatterChart from "./ScatterChart.svelte";
import Sparkline from "./Sparkline.svelte";

const categories = ["Jan", "Feb", "Mar", "Apr", "May"];
const series = [
	{ name: "Revenue", data: [12, 18, 9, 24, 30] },
	{ name: "Cost", data: [8, 10, 7, 14, 16] },
];

// biome-ignore lint/suspicious/noExplicitAny: heterogeneous chart prop shapes
const cases: Array<[string, Component<any>, Record<string, unknown>]> = [
	["LineChart", LineChart, { series, categories }],
	["LineChart (area)", LineChart, { series, categories, area: true }],
	["BarChart", BarChart, { series, categories }],
	[
		"BarChart (horizontal stacked)",
		BarChart,
		{ series, categories, horizontal: true, stacked: true },
	],
	[
		"PieChart",
		PieChart,
		{
			data: [
				{ name: "A", value: 40 },
				{ name: "B", value: 60 },
			],
		},
	],
	[
		"PieChart (donut + centerLabel)",
		PieChart,
		{
			data: [
				{ name: "A", value: 40 },
				{ name: "B", value: 60 },
			],
			donut: true,
			centerLabel: { value: "100", label: "Total" },
		},
	],
	[
		"PieChart (rose)",
		PieChart,
		{
			data: [
				{ name: "A", value: 40 },
				{ name: "B", value: 60 },
			],
			rose: true,
		},
	],
	[
		"ScatterChart",
		ScatterChart,
		{
			series: [
				{
					name: "S",
					data: [
						[1, 2],
						[2, 5],
						[3, 3],
					],
				},
			],
			xName: "x",
			yName: "y",
		},
	],
	[
		"ScatterChart (bubble)",
		ScatterChart,
		{
			series: [
				{
					name: "S",
					data: [
						[1, 2, 10],
						[2, 5, 30],
						[3, 3, 20],
					],
				},
			],
		},
	],
	[
		"RadarChart",
		RadarChart,
		{
			indicators: [
				{ name: "Speed", max: 10 },
				{ name: "Strength", max: 10 },
				{ name: "Technique", max: 10 },
			],
			series: [
				{ name: "A", values: [7, 5, 8] },
				{ name: "B", values: [4, 9, 6] },
			],
		},
	],
	["GaugeChart", GaugeChart, { value: 72, label: "Usage", animated: false }],
	["GaugeChart (ring)", GaugeChart, { value: 40, variant: "ring", label: "Goal" }],
	[
		"HeatmapChart (calendar)",
		HeatmapChart,
		{
			variant: "calendar",
			range: ["2026-01-01", "2026-03-31"],
			data: [
				["2026-01-05", 3],
				["2026-02-10", 8],
				["2026-03-15", 5],
			],
		},
	],
	[
		"HeatmapChart (matrix)",
		HeatmapChart,
		{
			variant: "matrix",
			xCategories: ["Mon", "Tue", "Wed"],
			yCategories: ["9am", "10am"],
			matrixData: [
				[0, 0, 3],
				[1, 0, 7],
				[2, 1, 5],
			],
		},
	],
	["Sparkline", Sparkline, { data: [1, 3, 2, 5, 4, 6], trend: "up" }],
	["Sparkline (bar)", Sparkline, { data: [1, 3, 2, 5, 4, 6], variant: "bar" }],
	["Sparkline (gaps)", Sparkline, { data: [1, 3, null, 5, null, 6, 4, null, 2, 5], trend: "up" }],
];

/** Fraction-free count of non-transparent pixels, so "something was painted" is observable. */
function paintedPixels(canvas: HTMLCanvasElement): number {
	const ctx = canvas.getContext("2d");
	if (!ctx || canvas.width === 0 || canvas.height === 0) return 0;
	const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
	let n = 0;
	for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) n++;
	return n;
}

/** Cheap content fingerprint (FNV-1a over the pixel buffer). */
function fingerprint(canvas: HTMLCanvasElement): string {
	const ctx = canvas.getContext("2d");
	if (!ctx) return "";
	const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
	let h = 2166136261;
	for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619);
	return (h >>> 0).toString(16);
}

/** Waits until two consecutive polls (100ms apart, vi.waitFor's interval) see identical pixels, i.e. the animation is done. */
async function stablePixels(canvas: HTMLCanvasElement): Promise<string> {
	let prev = "";
	await vi.waitFor(
		() => {
			const cur = fingerprint(canvas);
			const same = cur === prev;
			prev = cur;
			expect(same).toBe(true);
		},
		{ timeout: 10_000, interval: 100 }
	);
	return prev;
}

async function mountedCanvas(container: HTMLElement): Promise<HTMLCanvasElement> {
	await vi.waitFor(() => expect(container.querySelector("canvas")).not.toBeNull(), {
		timeout: 15_000,
	});
	return container.querySelector("canvas") as HTMLCanvasElement;
}

let errors: MockInstance<typeof console.error>;
let initialScheme: "light" | "dark";

beforeEach(async () => {
	await page.viewport(1280, 720);
	errors = vi.spyOn(console, "error");
	initialScheme = colorScheme.resolved;
});

afterEach(() => {
	errors.mockRestore();
	if (colorScheme.resolved !== initialScheme) colorScheme.toggle();
});

describe("charts", () => {
	it.each(cases)(
		"%s mounts a painted canvas from data-only props without errors",
		async (_name, Comp, props) => {
			const screen = await render(Comp, props);
			const canvas = await mountedCanvas(screen.container);

			const wrap = screen.container.querySelector(".ca-chart-wrap") as HTMLElement;
			expect(wrap.contains(canvas)).toBe(true);
			await vi.waitFor(() => expect(canvas.width).toBeGreaterThan(0));
			expect(canvas.height).toBeGreaterThan(0);
			await vi.waitFor(() => expect(paintedPixels(canvas)).toBeGreaterThan(0), { timeout: 10_000 });
			expect(errors).not.toHaveBeenCalled();
		}
	);

	it("honours the height prop", async () => {
		const screen = await render(LineChart, { series, categories, height: "180px" });
		await mountedCanvas(screen.container);
		const wrap = screen.container.querySelector(".ca-chart-wrap") as HTMLElement;
		expect(wrap.getBoundingClientRect().height).toBe(180);
	});

	it("PieChart centerLabel renders the KPI overlay text", async () => {
		const screen = await render(PieChart, {
			data: [{ name: "A", value: 1 }],
			donut: true,
			centerLabel: { value: "1.234", label: "Orders" },
		});
		await expect.element(screen.getByText("1.234")).toBeInTheDocument();
		await expect.element(screen.getByText("Orders")).toBeInTheDocument();
	});

	it("PieChart center value has tabular digits: a changing count keeps its width (#997)", async () => {
		const screen = await render(PieChart, {
			data: [{ name: "A", value: 1 }],
			donut: true,
			centerLabel: { value: "111", label: "Orders" },
		});
		const value = screen.container.querySelector(".ca-pie-center__value") as HTMLElement;
		expect(getComputedStyle(value).fontVariantNumeric).toBe("tabular-nums");
		const ones = value.getBoundingClientRect().width;
		await screen.rerender({ centerLabel: { value: "888", label: "Orders" } });
		await expect.element(screen.getByText("888")).toBeInTheDocument();
		expect(value.getBoundingClientRect().width).toBeCloseTo(ones, 1);
	});

	it("repaints with new data without remounting the canvas", async () => {
		const screen = await render(LineChart, { series, categories });
		const canvas = await mountedCanvas(screen.container);
		const before = await stablePixels(canvas);

		await screen.rerender({ series: [{ name: "Revenue", data: [30, 2, 40, 1, 50] }], categories });
		await vi.waitFor(async () => expect(await stablePixels(canvas)).not.toBe(before), {
			timeout: 10_000,
		});
		expect(screen.container.querySelector("canvas")).toBe(canvas);
		expect(errors).not.toHaveBeenCalled();
	});

	it("re-themes the canvas when the colour scheme toggles", async () => {
		// Start from a scheme that is actually applied to <html>; the store alone may not be.
		colorScheme.setPreference("dark");
		const screen = await render(LineChart, { series, categories });
		const canvas = await mountedCanvas(screen.container);
		const host = screen.container.querySelector(".ca-chart-container") as HTMLElement;
		type AppliedAxis = { xAxis: { axisLabel: { color: string } }[] };
		// getOption() returns the loose ECharts union; LineChart always sets one xAxis with a label color.
		const axisColor = () => {
			const applied = echarts.getInstanceByDom(host)?.getOption() as unknown as
				| AppliedAxis
				| undefined;
			return applied?.xAxis[0].axisLabel.color;
		};
		const colorBefore = axisColor();
		const before = await stablePixels(canvas);

		colorScheme.toggle();
		// The applied option itself must carry the new theme's tokens, not just repaint.
		await vi.waitFor(() => expect(axisColor()).not.toBe(colorBefore), { timeout: 10_000 });
		await vi.waitFor(async () => expect(await stablePixels(canvas)).not.toBe(before), {
			timeout: 10_000,
		});
		expect(screen.container.querySelector("canvas")).toBe(canvas);
		expect(paintedPixels(canvas)).toBeGreaterThan(0);
		expect(errors).not.toHaveBeenCalled();
	});

	it("unmounts cleanly (resize observer + chart disposed) without errors", async () => {
		const screen = await render(BarChart, { series, categories });
		await mountedCanvas(screen.container);
		screen.unmount();
		await vi.waitFor(() => expect(document.querySelector("canvas")).toBeNull());
		expect(errors).not.toHaveBeenCalled();
	});

	it("horizontal BarChart lists the first category at the top; vertical keeps its axis untouched", async () => {
		type Axis = { inverse?: boolean; type?: string }[];
		const axes = async (props: { horizontal: boolean }) => {
			const screen = await render(BarChart, { series, categories, ...props });
			await mountedCanvas(screen.container);
			const host = screen.container.querySelector(".ca-chart-container") as HTMLElement;
			const applied = echarts.getInstanceByDom(host)?.getOption() as unknown as {
				xAxis: Axis;
				yAxis: Axis;
			};
			return applied;
		};
		const horizontal = await axes({ horizontal: true });
		expect(horizontal.yAxis[0].type).toBe("category");
		expect(horizontal.yAxis[0].inverse).toBe(true);
		const vertical = await axes({ horizontal: false });
		expect(vertical.xAxis[0].inverse).toBeFalsy();
	});

	// #1061: in dark mode the axis bands showed through near-transparent empty cells as a checkerboard that read
	// like data, and the legend was a draggable control taking ~64 px.
	it("matrix heatmap: no bands, empty cells on the sunken surface, a static legend that can go", async () => {
		type Applied = {
			xAxis: { splitArea?: { show?: boolean } }[];
			yAxis: { splitArea?: { show?: boolean } }[];
			visualMap: { show?: boolean; calculable?: boolean; inRange: { color: string[] } }[];
		};
		const matrix = {
			variant: "matrix" as const,
			xCategories: ["Mon", "Tue", "Wed"],
			yCategories: ["9am", "10am"],
			matrixData: [
				[0, 0, 0],
				[1, 0, 3],
				[2, 1, 0],
			] as [number, number, number][],
		};
		const applied = async (props: Record<string, unknown>) => {
			const screen = await render(HeatmapChart, { ...matrix, ...props });
			await mountedCanvas(screen.container);
			const host = screen.container.querySelector(".ca-chart-container") as HTMLElement;
			const option = echarts.getInstanceByDom(host)?.getOption() as unknown as Applied;
			screen.unmount();
			return option;
		};
		colorScheme.setPreference("dark");
		const token = getComputedStyle(document.documentElement)
			.getPropertyValue("--ca-surface-sunken")
			.trim();
		// The token is oklch, which a visualMap stop rejects: the stop is the same colour as an rgb() pixel.
		const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
		ctx.fillStyle = token;
		ctx.fillRect(0, 0, 1, 1);
		const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
		const sunken = `rgb(${r}, ${g}, ${b})`;
		const plain = await applied({});
		expect(plain.xAxis[0].splitArea?.show).toBeFalsy();
		expect(plain.yAxis[0].splitArea?.show).toBeFalsy();
		expect(plain.visualMap[0].calculable).toBe(false);
		expect(plain.visualMap[0].show).not.toBe(false);
		expect(plain.visualMap[0].inRange.color[0]).toBe(sunken);
		const tuned = await applied({ bands: true, legend: false, emptyColor: "rgb(1, 2, 3)" });
		expect(tuned.xAxis[0].splitArea?.show).toBe(true);
		expect(tuned.visualMap[0].show).toBe(false);
		expect(tuned.visualMap[0].inRange.color[0]).toBe("rgb(1, 2, 3)");
		expect(errors).not.toHaveBeenCalled();
	});
});

describe("chart theme scope", () => {
	it("charts inside a data-theme-scope island read that island's tokens, not :root", async () => {
		const { default: ScopeHarness } = await import("./ChartScopeHarness.test.svelte");
		const screen = await render(ScopeHarness);
		const probe = (id: string) =>
			screen.container.querySelector(`[data-testid="${id}"]`) as HTMLElement;
		await expect.poll(() => probe("light").dataset.brand).toBeTruthy();
		// Different presets and schemes in one page: a chart reading :root would see one value in both.
		expect(probe("light").dataset.brand).not.toBe(probe("dark").dataset.brand);
		// The palette follows the island's own preset (ocean vs violet lead colors). Ocean's #0ea5e9 is
		// darkened to 3:1 on the light island's card (#1129); violet already passes on the dark one.
		expect(probe("light").dataset.palette).toBe("#0098dc");
		expect(probe("dark").dataset.palette).toBe("#8b5cf6");
	});
});
