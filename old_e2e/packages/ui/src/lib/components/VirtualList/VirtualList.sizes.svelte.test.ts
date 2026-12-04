import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import Harness from "./VirtualListSizes.test.svelte";

// #1046: rows were known only once mounted, so each row entering the viewport re-measured, changed
// scrollHeight and rewrote scrollTop mid-gesture: a scroll of 6000px moved ~4000px.
const TRUE_TOTAL = Array.from({ length: 400 }, (_, i) => 49 + ((i * 37) % 357)).reduce(
	(a, b) => a + b,
	0
);
const frame = () => {
	const { promise, resolve } = Promise.withResolvers<void>();
	requestAnimationFrame(() => resolve());
	return promise;
};
const scroller = () =>
	document.querySelector(".ca-virtual-list__scroller, [role='region']") as HTMLElement;

describe("VirtualList sizes (#1046)", () => {
	it("a per-row estimate makes the content height right before anything is measured", async () => {
		await render(Harness, { exact: true });
		await frame();
		expect(Math.round(scroller().scrollHeight)).toBe(TRUE_TOTAL);
	});

	it("a scroll of 60 x 100px moves 6000px when the estimates are right", async () => {
		await render(Harness, { exact: true });
		await frame();
		const el = scroller();
		el.scrollTop = 20000;
		await frame();
		const start = el.scrollTop;
		const height = el.scrollHeight;
		for (let i = 0; i < 60; i++) {
			el.scrollTop -= 100;
			await frame();
		}
		await frame();
		expect(Math.round(start - el.scrollTop)).toBe(6000);
		expect(el.scrollHeight).toBe(height);
	});

	it("sizes measured by one mount seed the next: the height is known at once", async () => {
		let seen: ReadonlyMap<string | number, number> = new Map();
		const first = await render(Harness, {
			onsizes: (s: ReadonlyMap<string | number, number>) => (seen = new Map(s)),
		});
		await frame();
		const el = scroller();
		// 800px a step stays inside the mounted window (600px + 6 overscan rows of at least 49px each).
		for (let y = 0; y < TRUE_TOTAL; y += 800) {
			el.scrollTop = y;
			await frame();
		}
		await frame();
		expect(seen.size).toBe(400);
		first.unmount();
		await render(Harness, { initialSizes: seen });
		await frame();
		expect(Math.round(scroller().scrollHeight)).toBe(TRUE_TOTAL);
	});

	// One single estimate (72px against rows of 49 to 405px): measuring ahead while the list is idle
	// makes the rows around the viewport known before the gesture, so the gesture keeps its distance.
	it("measureAhead: with one estimate, a 6000px scroll after an idle moment moves 6000px", async () => {
		await render(Harness, { measureAhead: 12 });
		await frame();
		const el = scroller();
		el.scrollTop = 20000;
		// Idle: wait until the content height has stopped changing for 20 frames.
		let last = -1;
		let still = 0;
		for (let f = 0; f < 600 && still < 20; f++) {
			await frame();
			still = el.scrollHeight === last ? still + 1 : 0;
			last = el.scrollHeight;
		}
		const start = el.scrollTop;
		const height = el.scrollHeight;
		for (let i = 0; i < 60; i++) {
			el.scrollTop -= 100;
			await frame();
		}
		await frame();
		expect(Math.round(start - el.scrollTop)).toBe(6000);
		expect(el.scrollHeight).toBe(height);
		// The warm-up window shrinks back once the band is measured: only a screenful stays mounted.
		expect(el.querySelectorAll(".probe-row").length).toBeLessThan(40);
	});
});
