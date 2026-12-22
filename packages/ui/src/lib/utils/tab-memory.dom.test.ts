import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { defineRoutes } from "./routes.ts";
import { createTabMemory } from "./tab-memory.ts";

// Frames and the clock are the test's: `frames(ms)` runs one frame every 16ms.
const real = { raf: requestAnimationFrame, caf: cancelAnimationFrame, now: performance.now };
let queue = new Map<number, FrameRequestCallback>();
let clock = 0;
let next = 0;
beforeEach(() => {
	queue = new Map();
	clock = 0;
	globalThis.requestAnimationFrame = (fn) => {
		queue.set(++next, fn);
		return next;
	};
	globalThis.cancelAnimationFrame = (id) => void queue.delete(id);
	performance.now = () => clock;
});
afterEach(() => {
	frames(10_000);
	globalThis.requestAnimationFrame = real.raf;
	globalThis.cancelAnimationFrame = real.caf;
	performance.now = real.now;
});
function frames(ms: number) {
	for (const end = clock + ms; clock < end;) {
		clock += 16;
		const due = [...queue.values()];
		queue.clear();
		for (const fn of due) fn(clock);
	}
}

/** A scroller whose content the test fills: it clamps like the browser. */
function scroller() {
	const view = {
		max: 2000,
		y: 0,
		get: () => view.y,
		set: (y: number) => void (view.y = Math.min(y, view.max)),
	};
	return view;
}

/** Leaves tab /a at 900px for /b, then returns while the list is still empty. */
async function returnToEmptyList() {
	const view = scroller();
	const tabs = createTabMemory({ roots: ["/a", "/b"], storage: null, scroll: view });
	view.y = 900;
	await tabs.visit("/a", "/b", () => {});
	view.y = view.max = 0;
	await tabs.visit("/b", "/a", () => {});
	return view;
}

describe("tab memory scroll restore (#2315)", () => {
	it("restores a list filled 500ms after navigation, then stops", async () => {
		const view = await returnToEmptyList();
		frames(500);
		view.max = 2000;
		frames(32);
		expect(view.y).toBe(900);
		expect(queue.size).toBe(0);
	});

	it.each(["wheel", "touchstart", "keydown", "pointerdown"])(
		"a user %s cancels the restore",
		async (type) => {
			const view = await returnToEmptyList();
			frames(100);
			window.dispatchEvent(new Event(type));
			view.max = 2000;
			frames(500);
			expect(view.y).toBe(0);
			expect(queue.size).toBe(0);
		}
	);

	it("gives up after a bounded time", async () => {
		await returnToEmptyList();
		frames(5000);
		expect(queue.size).toBe(0);
	});

	it("remembers a child route outside its tab's prefix", async () => {
		const routes = defineRoutes({
			"/sales": { title: "Sales", tab: true },
			"/home": { title: "Home", tab: true },
			"/invoices/:id": { title: "Invoice", parent: "/sales" },
		});
		const tabs = createTabMemory({ roots: routes, storage: null, scroll: scroller() });
		const went: string[] = [];
		const go = (p: string) => void went.push(p);
		await tabs.visit("/invoices/1", "/home", go);
		await tabs.visit("/home", "/sales", go);
		expect(went).toEqual(["/home", "/invoices/1"]);
	});
});
