import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import ChartCard from "./ChartCard.test.svelte";

// #1122: one card for every chart: dot legend (required from two series), and a body box that keeps its
// height whether the chart is ready, loading, empty or failed.
const body = (c: HTMLElement) => q(c, ".ca-chart-card__body").getBoundingClientRect().height;
const names = (c: HTMLElement) =>
	[...c.querySelectorAll(".ca-chart-card__legend-item")].map((e) => e.textContent?.trim());

afterEach(() => vi.restoreAllMocks());

describe("ChartCard (#1122)", () => {
	it("lists two or more series as a legend of coloured dots, one colour each", async () => {
		await page.viewport(390, 844);
		const screen = await render(ChartCard, {});
		const root = screen.container as HTMLElement;
		expect(names(root)).toEqual(["Pix", "Cartão"]);
		const list = q(root, ".ca-chart-card__legend");
		expect(list.getAttribute("aria-label")).toBe("Legend");
		await expect
			.poll(() => {
				const dots = [...root.querySelectorAll(".ca-chart-card__dot")].map(
					(d) => getComputedStyle(d).backgroundColor
				);
				return new Set(dots).size === 2 && dots.every((c) => c !== "rgba(0, 0, 0, 0)");
			})
			.toBe(true);
		expect(await checkA11y(root)).toHaveNoViolations();
	});

	it("a series colour wins, and one series needs no legend", async () => {
		const own = await render(ChartCard, {
			series: [{ name: "A", color: "#ff0000" }, { name: "B" }],
		});
		await expect
			.poll(() => getComputedStyle(q(own.container, ".ca-chart-card__dot")).backgroundColor)
			.toBe("rgb(255, 0, 0)");
		const one = await render(ChartCard, { series: [{ name: "Pix" }] });
		expect(one.container.querySelector(".ca-chart-card__legend")).toBeNull();
	});

	it("warns in dev when two or more series have no legend", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(ChartCard, { legend: false });
		await expect
			.poll(() => warn.mock.calls.some((c) => String(c[0]).includes("legend={false}")))
			.toBe(true);
	});

	it("does not warn with the legend on", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(ChartCard, { series: [{ name: "A" }, { name: "B" }], legend: true });
		await new Promise((r) => requestAnimationFrame(() => r(null)));
		expect(warn.mock.calls.filter((c) => String(c[0]).includes("legend"))).toEqual([]);
	});

	it("ready, loading, empty and error keep the same body height", async () => {
		await page.viewport(390, 844);
		const ready = await render(ChartCard, { height: "240px" });
		const h = body(ready.container as HTMLElement);
		expect(h).toBe(240);
		for (const status of ["loading", "empty", "error"] as const) {
			const s = await render(ChartCard, { height: "240px", status });
			expect(body(s.container as HTMLElement), status).toBe(h);
			expect(await checkA11y(s.container)).toHaveNoViolations();
		}
	});

	it("names each state for assistive tech and marks loading busy", async () => {
		const loading = await render(ChartCard, { status: "loading" });
		expect(q(loading.container, "[role=img]").getAttribute("aria-label")).toBe("Loading chart");
		expect(q(loading.container, ".ca-chart-card__body").getAttribute("aria-busy")).toBe("true");
		const empty = await render(ChartCard, {
			status: "empty",
			emptyLabel: "Aparece após a primeira venda",
		});
		expect(q(empty.container, "[role=img]").getAttribute("aria-label")).toBe(
			"Aparece após a primeira venda"
		);
		const error = await render(ChartCard, { status: "error" });
		expect(q(error.container, "[role=alert]").textContent).toContain("Could not load the chart");
	});

	it("error shows a retry button only when asked, and it calls back", async () => {
		const none = await render(ChartCard, { status: "error" });
		expect(none.container.querySelector("button")).toBeNull();
		const onretry = vi.fn();
		const s = await render(ChartCard, { status: "error", onretry });
		await s.getByRole("button", { name: "Try again" }).click();
		expect(onretry).toHaveBeenCalledOnce();
	});

	it("moneyAxis writes the ticks of the chart and valueFormatter keeps the tooltip", async () => {
		await page.viewport(390, 844);
		const screen = await render(ChartCard, {});
		const el = q(screen.container, ".ca-chart-container");
		const { default: ec } = await import("./echarts.js");
		await expect.poll(() => ec.getInstanceByDom(el)).toBeTruthy();
		const opt = ec.getInstanceByDom(el)?.getOption() as {
			yAxis: { axisLabel: { formatter: (v: number) => string } }[];
			tooltip: { valueFormatter: (v: number) => string }[];
		};
		expect(opt.yAxis[0].axisLabel.formatter(150000)).toBe("R$\u00a01,5\u00a0mil");
		expect(opt.tooltip[0].valueFormatter(150000)).toBe("1500 reais");
	});
});
