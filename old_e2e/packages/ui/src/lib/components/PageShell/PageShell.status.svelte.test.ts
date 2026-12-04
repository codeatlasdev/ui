import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./PageShellStatus.test.svelte";

// #1068: a status row that appears with the data pushed the page down (CLS 0.54 at 360px on a slow
// API). The row keeps its height before the chips arrive and never wraps; with the list keeping its
// row count and the aside's Card in `skeleton`, nothing on the page moves when the data lands.
const box = (sel: string) => (document.querySelector(sel) as HTMLElement).getBoundingClientRect();

describe("PageShell status row (#1068)", () => {
	for (const width of [360, 390])
		for (const skeleton of [0, 4])
			it(`${width}px, skeleton ${skeleton}: nothing moves when the data arrives`, async () => {
				await page.viewport(width, 800);
				const screen = await render(Harness, { skeleton });
				const list = box(".probe-list").top;
				const aside = box(".ca-page-shell__aside");
				await screen.rerender({ loaded: true, skeleton });
				await expect.element(screen.getByText("Overdue invoice")).toBeInTheDocument();
				expect(box(".probe-list").top).toBeCloseTo(list, 0);
				expect(box(".ca-page-shell__aside").top).toBeCloseTo(aside.top, 0);
				expect(box(".ca-page-shell__aside").height).toBeCloseTo(aside.height, 0);
			});

	it("many chips stay on one line and scroll sideways; the page never does", async () => {
		await page.viewport(360, 800);
		const screen = await render(Harness, { loaded: true, chips: 6 });
		const row = document.querySelector(".ca-page-shell__status") as HTMLElement;
		const tops = [...row.querySelectorAll(".ca-status-chip")].map((c) =>
			Math.round(c.getBoundingClientRect().top)
		);
		expect(new Set(tops).size).toBe(1);
		expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("statusSkeleton renders that many skeleton chips, busy for assistive tech", async () => {
		await page.viewport(390, 800);
		const screen = await render(Harness, { skeleton: 3 });
		const row = document.querySelector(".ca-page-shell__status") as HTMLElement;
		expect(row.querySelectorAll("[data-skeleton]")).toHaveLength(3);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
