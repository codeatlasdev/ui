import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./Kanban.test.svelte";

// #1049: the wheel's target must hold for the whole gesture, and Shift+wheel is always sideways.
const SHIFT = 8;
const wheel = (x: number, y: number, deltaY: number, modifiers = 0) =>
	cdp().send("Input.dispatchMouseEvent", {
		type: "mouseWheel",
		x,
		y,
		deltaX: 0,
		deltaY,
		modifiers,
	});
const frame = () => {
	const { promise, resolve } = Promise.withResolvers<void>();
	requestAnimationFrame(() => resolve());
	return promise;
};

async function board() {
	await page.viewport(800, 700);
	await render(Harness);
	await frame();
	const probe = document.querySelector(".ca-kanban__board") as HTMLElement;
	expect(probe.scrollWidth - probe.clientWidth).toBeGreaterThan(330);
	const el = document.querySelector(".ca-kanban__board") as HTMLElement;
	const cols = [...document.querySelectorAll<HTMLElement>("[data-kanban-column]")];
	return { el, cols };
}

describe("Kanban wheel gesture (#1049)", () => {
	it("a wheel that starts between columns keeps panning the board for the whole gesture", async () => {
		const { el, cols } = await board();
		// The gap right of a column whose list scrolls; a wheel up slides that list under the still cursor.
		const k = cols.findIndex((c) => {
			const l = c.querySelector<HTMLElement>(".ca-kanban__list");
			return !!l && l.scrollHeight > l.clientHeight;
		});
		expect(k).toBeGreaterThanOrEqual(0);
		el.scrollLeft = 200;
		await frame();
		const a = cols[k].getBoundingClientRect();
		const b = cols[k + 1].getBoundingClientRect();
		const x = (a.right + b.left) / 2;
		const y = a.top + a.height / 2;
		// One gesture: ticks back to back, as a wheel sends them (a CDP round-trip per tick is ~300 ms here).
		await Promise.all(Array.from({ length: 4 }, () => wheel(x, y, -40)));
		await frame();
		// Every tick went to the board, also after a list slid under the still cursor.
		// Wheel events coalesce within a frame, so the exact sum varies; before #1049 only the first
		// tick (40px) reached the board and the rest went to the list under the cursor.
		expect(200 - el.scrollLeft).toBeGreaterThan(80);
	});

	it("Shift+wheel over a card pans the board, not the column list", async () => {
		const { el } = await board();
		const list = [...document.querySelectorAll<HTMLElement>(".ca-kanban__list")].find(
			(l) => l.scrollHeight > l.clientHeight
		);
		expect(list).toBeTruthy();
		const card = (list as HTMLElement).querySelector<HTMLElement>(
			".ca-kanban__body"
		) as HTMLElement;
		const r = card.getBoundingClientRect();
		for (let i = 0; i < 4; i++) {
			await wheel(r.left + 10, r.top + 10, 40, SHIFT);
			await frame();
		}
		expect((list as HTMLElement).scrollTop).toBe(0);
		expect(Math.round(el.scrollLeft)).toBe(160);
	});
});
