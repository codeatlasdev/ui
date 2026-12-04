import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { assignChartColors, chartPalette } from "./palette.js";
import RankedBar from "./RankedBar.svelte";

const five = [
	{ label: "Instagram", value: 120 },
	{ label: "Indicação de clientes", value: 80 },
	{ label: "Google", value: 40 },
	{ label: "WhatsApp", value: 20 },
	{ label: "Outros", value: 10 },
];
const rows = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".ca-ranked-bar__row")];
const fill = (row: HTMLElement) => q(row, ".ca-progress__indicator");
const rgb = (hex: string) =>
	`rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

describe("RankedBar", () => {
	it("5 items keep label, bar and value on one line at 360px", async () => {
		await page.viewport(360, 780);
		const screen = await render(RankedBar, { items: five, label: "Leads by source" });
		const list = q(screen.container, ".ca-ranked-bar");
		expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
		const found = rows(screen.container);
		expect(found).toHaveLength(5);
		for (const row of found) {
			const [label, bar, value] = ["label", "bar", "value"].map((p) =>
				q(row, `.ca-ranked-bar__${p}`).getBoundingClientRect()
			);
			const mid = (r: DOMRect) => r.top + r.height / 2;
			// Centred on the same line: no part sits on a second line.
			expect(Math.abs(mid(label) - mid(bar)), row.textContent ?? "").toBeLessThan(2);
			expect(Math.abs(mid(value) - mid(bar))).toBeLessThan(2);
			expect(row.getBoundingClientRect().height).toBeLessThan(label.height * 2);
			expect(bar.width).toBeGreaterThan(60);
			expect(value.right).toBeLessThanOrEqual(list.getBoundingClientRect().right + 0.5);
		}
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("bars are proportional to the largest value and the number is always written", async () => {
		const screen = await render(RankedBar, { items: five });
		const found = rows(screen.container);
		expect(fill(found[0]).style.width).toBe("100%");
		expect(fill(found[1]).style.width).toBe("66.6667%");
		expect(found.map((r) => q(r, ".ca-ranked-bar__value").textContent)).toEqual([
			"120",
			"80",
			"40",
			"20",
			"10",
		]);
	});

	it("floor sets the scale of small values: four 1s with floor 5 are 20% each (#1079)", async () => {
		const items = ["a", "b", "c", "d"].map((label) => ({ label, value: 1 }));
		const screen = await render(RankedBar, { items, floor: 5 });
		expect(rows(screen.container)).toHaveLength(4);
		for (const row of rows(screen.container)) {
			expect(fill(row).style.width).toBe("20%");
			await expect.element(q(row, ".ca-ranked-bar__value")).toHaveTextContent("1");
		}
	});

	it("a non-zero value never draws thinner than 3% of the track; zero draws nothing", async () => {
		const screen = await render(RankedBar, {
			items: [
				{ label: "big", value: 100000 },
				{ label: "tiny", value: 1 },
				{ label: "none", value: 0 },
			],
		});
		const [, tiny, none] = rows(screen.container);
		const track = q(tiny, ".ca-progress__track").getBoundingClientRect().width;
		expect(fill(tiny).getBoundingClientRect().width).toBeGreaterThanOrEqual(track * 0.03 - 0.5);
		expect(fill(none).getBoundingClientRect().width).toBe(0);
		await expect.element(q(none, ".ca-ranked-bar__value")).toHaveTextContent("0");
	});

	it("is a list of items; the bars are decorative", async () => {
		const screen = await render(RankedBar, { items: five, label: "Leads by source" });
		await expect.element(screen.getByRole("list", { name: "Leads by source" })).toBeVisible();
		expect(screen.getByRole("listitem").elements()).toHaveLength(5);
		expect(
			screen.container.querySelectorAll("[role=progressbar]:not([aria-hidden=true])")
		).toHaveLength(0);
	});

	it("a custom format writes the value", async () => {
		const screen = await render(RankedBar, {
			items: [{ label: "Pix", value: 1500 }],
			format: (v: number) => `R$ ${v / 100}`,
		});
		await expect.element(screen.getByText("R$ 15")).toBeVisible();
	});

	it("colours come from the chart palette: brand by default, one per item in series", async () => {
		const brand = await render(RankedBar, { items: five });
		await expect
			.poll(() => getComputedStyle(fill(rows(brand.container)[0])).backgroundColor)
			.toBe(rgb(chartPalette()[0]));
		brand.unmount();
		const series = await render(RankedBar, { items: five, colors: "series" });
		const expected = assignChartColors(five.map((i) => i.label));
		await expect
			.poll(() => rows(series.container).map((r) => getComputedStyle(fill(r)).backgroundColor))
			.toEqual(five.map((i) => rgb(expected[i.label])));
	});
});
