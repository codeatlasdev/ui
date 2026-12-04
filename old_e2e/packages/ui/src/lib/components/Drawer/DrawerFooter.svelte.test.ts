import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import Harness from "./DrawerFooter.test.svelte";

// #1350: an overlay footer is one line or a stack, never half of each: no orphan button on a
// second line, no label broken over two lines.
async function footer(three: boolean) {
	await page.viewport(1280, 800);
	await render(Harness, { three });
	await expect.element(page.getByRole("dialog")).toBeVisible();
	await settled();
	const bar = document.querySelector(".ca-drawer__actions") as HTMLElement;
	const buttons = [...bar.querySelectorAll<HTMLElement>(".ca-btn")];
	return { bar, buttons, rects: buttons.map((b) => b.getBoundingClientRect()) };
}

describe("Drawer footer (#1350)", () => {
	it("three long actions in a 360px drawer stack full width, no orphan, no broken label", async () => {
		const { bar, buttons, rects } = await footer(true);
		const rows = new Set(rects.map((r) => Math.round(r.top)));
		const inner = bar.clientWidth - Number.parseFloat(getComputedStyle(bar).paddingLeft) * 2;
		// One line or one per line.
		expect([1, buttons.length]).toContain(rows.size);
		if (rows.size > 1) for (const r of rects) expect(Math.round(r.width)).toBe(Math.round(inner));
		// Every button keeps one line of text and stays inside the panel.
		const heights = new Set(rects.map((r) => Math.round(r.height)));
		expect(heights.size).toBe(1);
		const edge = bar.getBoundingClientRect();
		for (const r of rects) {
			expect(r.left).toBeGreaterThanOrEqual(edge.left - 0.5);
			expect(r.right).toBeLessThanOrEqual(edge.right + 0.5);
		}
	});

	it("the footer is stacked before the first frame paints (no jump on open)", async () => {
		await page.viewport(1280, 800);
		let first: boolean | undefined;
		const seen = new MutationObserver(() => {
			const bar = document.querySelector(".ca-drawer__actions");
			if (bar && first === undefined) {
				seen.disconnect();
				// The microtask after the footer is inserted, before any frame: the state the first paint shows.
				queueMicrotask(() => (first = bar.hasAttribute("data-stacked")));
			}
		});
		seen.observe(document.body, { childList: true, subtree: true });
		await render(Harness, { three: true });
		await expect.poll(() => first).toBe(true);
	});

	it("two actions that fit stay on one line at the end", async () => {
		const { rects } = await footer(false);
		expect(new Set(rects.map((r) => Math.round(r.top))).size).toBe(1);
	});
});
