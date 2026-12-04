import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { assignChartColors } from "./palette.js";
import SegmentedBar from "./SegmentedBar.svelte";

const channels = [
	{ label: "Pix", value: 50 },
	{ label: "Cartão", value: 30 },
	{ label: "Boleto", value: 20 },
];
const pct = (c: HTMLElement) =>
	[...c.querySelectorAll(".ca-segmented-bar__pct")].map((e) =>
		Number.parseInt(e.textContent ?? "")
	);
const rgb = (hex: string) =>
	`rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

describe("SegmentedBar", () => {
	it("the shown percentages always add up to 100", async () => {
		for (const values of [
			[1, 1, 1],
			[1, 2],
			[7, 7, 7, 7, 7, 7, 1],
			[333, 333, 334],
		]) {
			const items = values.map((value, i) => ({ label: `s${i}`, value }));
			const screen = await render(SegmentedBar, { items });
			expect(
				pct(screen.container).reduce((a, b) => a + b, 0),
				values.join()
			).toBe(100);
			screen.unmount();
		}
	});

	it("has an accessible list with label, value and percentage of every segment", async () => {
		const screen = await render(SegmentedBar, { items: channels, label: "Revenue by channel" });
		await expect.element(screen.getByRole("list", { name: "Revenue by channel" })).toBeVisible();
		const items = screen.getByRole("listitem").elements();
		expect(items.map((i) => i.textContent?.replace(/\s+/g, " ").trim())).toEqual([
			"Pix 50 50%",
			"Cartão 30 30%",
			"Boleto 20 20%",
		]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("segments are proportional and fill the bar", async () => {
		await page.viewport(360, 780);
		const screen = await render(SegmentedBar, { items: channels });
		const bar = q(screen.container, ".ca-segmented-bar__bar");
		const widths = [...bar.querySelectorAll(".ca-segmented-bar__seg")].map(
			(s) => s.getBoundingClientRect().width
		);
		expect(widths).toHaveLength(3);
		expect(widths[0] / widths[2]).toBeGreaterThan(2.3);
		expect(widths[0] / widths[2]).toBeLessThan(2.7);
		const total = widths.reduce((a, b) => a + b, 0);
		const gap = bar.getBoundingClientRect().width - total;
		expect(gap).toBeLessThan(10);
		expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
	});

	it("colours come from the chart palette, one per segment", async () => {
		const screen = await render(SegmentedBar, { items: channels });
		const expected = assignChartColors(channels.map((c) => c.label));
		await expect
			.poll(() =>
				[...screen.container.querySelectorAll(".ca-segmented-bar__seg")].map(
					(s) => getComputedStyle(s).backgroundColor
				)
			)
			.toEqual(channels.map((c) => rgb(expected[c.label])));
		const swatches = [...screen.container.querySelectorAll(".ca-segmented-bar__swatch")].map(
			(s) => getComputedStyle(s).backgroundColor
		);
		expect(swatches).toEqual(channels.map((c) => rgb(expected[c.label])));
	});

	it("an item colour wins; a zero segment is listed but not drawn; all zero is 0%", async () => {
		const screen = await render(SegmentedBar, {
			items: [
				{ label: "Won", value: 4, color: "#112233" },
				{ label: "Lost", value: 0 },
			],
		});
		const segs = screen.container.querySelectorAll(".ca-segmented-bar__seg");
		expect(segs).toHaveLength(1);
		expect(getComputedStyle(segs[0]).backgroundColor).toBe("rgb(17, 34, 51)");
		expect(pct(screen.container)).toEqual([100, 0]);
		screen.unmount();
		const empty = await render(SegmentedBar, { items: [{ label: "a", value: 0 }] });
		expect(pct(empty.container)).toEqual([0]);
		expect(empty.container.querySelectorAll(".ca-segmented-bar__seg")).toHaveLength(0);
	});
});
