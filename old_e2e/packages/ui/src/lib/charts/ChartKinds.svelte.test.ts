import type { Component } from "svelte";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import CandlestickChart from "./CandlestickChart.svelte";
import echarts from "./echarts";
import FunnelChart from "./FunnelChart.svelte";
import SankeyChart from "./SankeyChart.svelte";
import TreemapChart from "./TreemapChart.svelte";

// #776: four more chart kinds. Each is a canvas, so each carries its data as a table for assistive tech
// (hidden on screen, in the page's reading order) and a name on the picture.
const funnel = [
	{ name: "Visits", value: 1000 },
	{ name: "Signups", value: 400 },
	{ name: "Paid", value: 50 },
];
const tree = [
	{
		name: "Cloud",
		children: [
			{ name: "AWS", value: 30 },
			{ name: "GCP", value: 10 },
		],
	},
	{ name: "SaaS", value: 60, color: "#0ea5e9" },
];
const links = [
	{ source: "Ads", target: "Site", value: 50 },
	{ source: "Organic", target: "Site", value: 30 },
	{ source: "Site", target: "Cart", value: 40 },
];
const candles = [
	{ label: "Mon", open: 10, high: 14, low: 9, close: 13 },
	{ label: "Tue", open: 13, high: 13, low: 8, close: 9 },
];

// biome-ignore lint/suspicious/noExplicitAny: heterogeneous chart prop shapes
const kinds: Array<[string, Component<any>, Record<string, unknown>, string, string[][]]> = [
	[
		"FunnelChart",
		FunnelChart,
		{ data: funnel, label: "Sales funnel" },
		"Sales funnel",
		[
			["Visits", "1,000", "100%"],
			["Signups", "400", "40%"],
			["Paid", "50", "5%"],
		],
	],
	[
		"TreemapChart",
		TreemapChart,
		{ data: tree, label: "Revenue by line" },
		"Revenue by line",
		[
			["Cloud / AWS", "30", "30%"],
			["Cloud / GCP", "10", "10%"],
			["SaaS", "60", "60%"],
		],
	],
	[
		"SankeyChart",
		SankeyChart,
		{ links, label: "Traffic flow" },
		"Traffic flow",
		[
			["Ads", "Site", "50"],
			["Organic", "Site", "30"],
			["Site", "Cart", "40"],
		],
	],
	[
		"CandlestickChart",
		CandlestickChart,
		{ data: candles, label: "Price" },
		"Price",
		[
			["Mon", "10", "14", "9", "13", "+3"],
			["Tue", "13", "13", "8", "9", "-4"],
		],
	],
];

const hostOf = (c: HTMLElement) => q(c, ".ca-chart-container");
const cells = (row: Element) =>
	[...row.querySelectorAll("th, td")].map((c) => c.textContent?.trim());
const painted = (canvas: HTMLCanvasElement) => {
	const ctx = canvas.getContext("2d");
	if (!ctx || !canvas.width || !canvas.height) return 0;
	const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
	let n = 0;
	for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) n++;
	return n;
};
type Applied = { series: Record<string, unknown>[] };
const applied = (c: HTMLElement) =>
	echarts.getInstanceByDom(hostOf(c))?.getOption() as unknown as Applied;

let errors: MockInstance<typeof console.error>;
beforeEach(async () => {
	await page.viewport(1280, 720);
	errors = vi.spyOn(console, "error");
});
afterEach(() => errors.mockRestore());

describe("chart kinds (#776)", () => {
	it.each(kinds)("%s paints a canvas from data-only props", async (_n, Comp, props) => {
		const screen = await render(Comp, props);
		await vi.waitFor(() => expect(screen.container.querySelector("canvas")).not.toBeNull(), {
			timeout: 15_000,
		});
		const canvas = q<HTMLCanvasElement>(screen.container, "canvas");
		await vi.waitFor(() => expect(painted(canvas)).toBeGreaterThan(0), { timeout: 10_000 });
		expect(errors).not.toHaveBeenCalled();
	});

	it.each(kinds)(
		"%s names the picture and lists its data as a table",
		async (_n, Comp, props, name, rows) => {
			const screen = await render(Comp, props);
			const picture = q(screen.container, "[role=img]");
			expect(picture.getAttribute("aria-label")).toBe(name);
			expect(picture.querySelector(".ca-chart-container, canvas")).not.toBeNull();
			const table = q(screen.container, "table.ca-sr-only");
			expect(table.querySelector("caption")?.textContent).toBe(name);
			expect([...table.querySelectorAll("tbody tr")].map(cells)).toEqual(rows);
			expect(
				[...table.querySelectorAll("thead th")].every((th) => th.getAttribute("scope") === "col")
			).toBe(true);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		}
	);

	it.each(kinds)(
		"%s without a label still has a name in the page's language",
		async (_n, Comp, props) => {
			const { label: _l, ...bare } = props;
			const screen = await render(Comp, bare);
			const name = q(screen.container, "[role=img]").getAttribute("aria-label");
			expect(name?.length).toBeGreaterThan(3);
			expect(q(screen.container, "caption").textContent).toBe(name);
		}
	);

	it.each(kinds)(
		"%s shows a skeleton while loading and a placeholder when empty",
		async (_n, Comp, props) => {
			const loading = await render(Comp, { ...props, loading: true });
			expect(q(loading.container, "[data-ca-chart-state]").dataset.caChartState).toBe("loading");
			expect(loading.container.querySelector("table")).toBeNull();
			const empty = await render(Comp, {
				...props,
				data: [],
				links: [],
				emptyLabel: "No sales yet",
			});
			const state = q(empty.container, "[data-ca-chart-state]");
			expect(state.dataset.caChartState).toBe("empty");
			expect(state.getAttribute("aria-label")).toBe("No sales yet");
			expect(empty.container.querySelector("table")).toBeNull();
		}
	);

	it("FunnelChart draws the stages in order with the formatter in the tooltip", async () => {
		const screen = await render(FunnelChart, {
			data: funnel,
			valueFormatter: (v: number) => `${v} u`,
		});
		await vi.waitFor(() => expect(applied(screen.container)?.series?.[0]?.type).toBe("funnel"), {
			timeout: 15_000,
		});
		const s = applied(screen.container).series[0] as { data: { name: string; value: number }[] };
		expect(s.data.map((d) => d.name)).toEqual(["Visits", "Signups", "Paid"]);
		expect(q(screen.container, "tbody tr").textContent).toContain("1000 u");
	});

	it("TreemapChart gives the series the tree and keeps a node's own hex colour", async () => {
		const screen = await render(TreemapChart, { data: tree });
		await vi.waitFor(() => expect(applied(screen.container)?.series?.[0]?.type).toBe("treemap"), {
			timeout: 15_000,
		});
		const s = applied(screen.container).series[0] as {
			data: { name: string; itemStyle?: { color?: string } }[];
		};
		expect(s.data.map((d) => d.name)).toEqual(["Cloud", "SaaS"]);
		expect(s.data[1].itemStyle?.color).toBe("#0ea5e9");
	});

	it("SankeyChart creates one node per name and paints them in hex", async () => {
		const screen = await render(SankeyChart, { links });
		await vi.waitFor(() => expect(applied(screen.container)?.series?.[0]?.type).toBe("sankey"), {
			timeout: 15_000,
		});
		const s = applied(screen.container).series[0] as {
			nodes?: { name: string; itemStyle?: { color?: string } }[];
			data?: { name: string; itemStyle?: { color?: string } }[];
		};
		const nodes: { name: string; itemStyle?: { color?: string } }[] = s.data ?? s.nodes ?? [];
		expect(nodes.map((n) => n.name)).toEqual(["Ads", "Site", "Organic", "Cart"]);
		for (const n of nodes) expect(n.itemStyle?.color).toMatch(/^#[0-9a-f]{6}$/i);
	});

	it("CandlestickChart orders each candle open, close, low, high and paints up and down in hex", async () => {
		const screen = await render(CandlestickChart, { data: candles });
		await vi.waitFor(
			() => expect(applied(screen.container)?.series?.[0]?.type).toBe("candlestick"),
			{
				timeout: 15_000,
			}
		);
		const s = applied(screen.container).series[0] as {
			data: number[][];
			itemStyle: { color: string; color0: string; borderColor: string; borderColor0: string };
		};
		expect(s.data.map((d) => [...d].slice(-4))).toEqual([
			[10, 13, 9, 14],
			[13, 9, 8, 13],
		]);
		for (const c of [
			s.itemStyle.color,
			s.itemStyle.color0,
			s.itemStyle.borderColor,
			s.itemStyle.borderColor0,
		]) {
			expect(c).toMatch(/^(#[0-9a-f]{6}|rgba?\()/i);
		}
		// A rising candle is hollow, a falling one filled: direction does not rest on colour alone.
		expect(s.itemStyle.color).toMatch(/^rgba\(0, ?0, ?0, ?0\)$/);
		expect(s.itemStyle.color0).not.toMatch(/, ?0\)$/);
	});
});
