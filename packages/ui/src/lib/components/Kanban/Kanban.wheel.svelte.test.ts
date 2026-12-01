import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./Kanban.test.svelte";

// #1049: the wheel's target must hold for the whole gesture, and Shift+wheel is always sideways.
const SHIFT = 8;
// `at` stamps the tick (seconds since the epoch, as CDP takes it), so a test sets the time between ticks
// that the page sees in `event.timeStamp`, whatever the machine's load does to the delivery (#1412).
const wheel = (x: number, y: number, deltaY: number, modifiers = 0, at?: number) =>
	cdp().send("Input.dispatchMouseEvent", {
		type: "mouseWheel",
		x,
		y,
		deltaX: 0,
		deltaY,
		modifiers,
		...(at === undefined ? {} : { timestamp: at }),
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
		// One gesture: ticks 10 ms apart by their stamps, as a wheel sends them (the page reads event.timeStamp).
		const t0 = Date.now() / 1000;
		await Promise.all(Array.from({ length: 4 }, (_, i) => wheel(x, y, -40, 0, t0 + i * 0.01)));
		await frame();
		// Every tick went to the board, also after a list slid under the still cursor.
		// Wheel events coalesce within a frame, so the exact sum varies; before #1049 only the first
		// tick (40px) reached the board and the rest went to the list under the cursor.
		expect(200 - el.scrollLeft).toBeGreaterThan(80);
	});

	it("late ticks of one gesture keep the board (#1412)", async () => {
		const { el, cols } = await board();
		const k = cols.findIndex((c) => {
			const l = c.querySelector<HTMLElement>(".ca-kanban__list");
			return !!l && l.scrollHeight > l.clientHeight;
		});
		el.scrollLeft = 200;
		await frame();
		const a = cols[k].getBoundingClientRect();
		const b = cols[k + 1].getBoundingClientRect();
		const x = (a.right + b.left) / 2;
		const y = a.top + a.height / 2;
		const t0 = Date.now() / 1000;
		for (let i = 0; i < 4; i++) {
			// A tick stamped 10 ms after the last one, handled 220 ms later: the main thread was busy.
			if (i > 0)
				// real-time: the delivery gap is the thing under test; the page's clock is event.timeStamp
				await new Promise((r) => setTimeout(r, 220));
			await wheel(x, y, -40, 0, t0 + i * 0.01);
			await frame();
		}
		// Every tick went to the board; the list that slid under the cursor got none (it is native only after a gap in the stamps).
		expect(200 - el.scrollLeft).toBe(160);
	});

	it("a 400 ms gap between ticks ends the gesture (#1412)", async () => {
		const { el, cols } = await board();
		const list = cols
			.map((c) => c.querySelector<HTMLElement>(".ca-kanban__list") as HTMLElement)
			.find((l) => l.scrollHeight > l.clientHeight) as HTMLElement;
		const k = cols.findIndex((c) => c.contains(list));
		el.scrollLeft = 200;
		await frame();
		const a = cols[k].getBoundingClientRect();
		const b = cols[k + 1].getBoundingClientRect();
		// The first tick is stamped 400 ms in the past; the second carries the real time.
		const t0 = Date.now() / 1000 - 0.4;
		await wheel((a.right + b.left) / 2, a.top + a.height / 2, -40, 0, t0);
		await frame();
		const after = el.scrollLeft;
		expect(200 - after).toBe(40);
		// The board slid: the list is where it is now.
		const r = list.getBoundingClientRect();
		// Over the part of the list still on screen: a new gesture, the list keeps it and the board stays.
		await wheel(r.right - 15, a.top + a.height / 2, 40, 0);
		await frame();
		expect(el.scrollLeft).toBe(after);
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
