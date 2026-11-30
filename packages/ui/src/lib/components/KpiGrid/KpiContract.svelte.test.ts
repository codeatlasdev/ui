import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./KpiContract.test.svelte";

// #1157: a KPI value never breaks, the currency stays glued to the number, and the grid answers
// its container, not the viewport.
const values = () => [...document.querySelectorAll<HTMLElement>(".ca-stat__value")];
const columns = () =>
	getComputedStyle(
		document.querySelector(".ca-kpi-grid__grid") as HTMLElement
	).gridTemplateColumns.split(" ").length;

describe("KPI contract (#1157)", () => {
	it("a value is one line even in a narrow card", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { width: "300px" });
		for (const v of values()) {
			expect(getComputedStyle(v).whiteSpace, v.textContent ?? "").toBe("nowrap");
			const line = Number.parseFloat(getComputedStyle(v).lineHeight);
			expect(v.getBoundingClientRect().height, v.textContent ?? "").toBeLessThan(line * 1.5);
		}
	});

	it("glues the currency symbol to the number with a no-break space", async () => {
		await render(Harness);
		const revenue = values().find((v) => v.textContent?.includes("1.234"));
		expect(revenue?.textContent).toContain("R$\u00a01.234.567,89");
	});

	it("the grid follows its container: the same viewport, different columns", async () => {
		await page.viewport(1440, 900);
		const wide = await render(Harness, { width: "1200px" });
		const many = columns();
		wide.unmount();
		await render(Harness, { width: "360px" });
		expect(columns()).toBeLessThan(many);
	});
});
