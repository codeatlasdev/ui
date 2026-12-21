import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());
afterEach(() => {
	document.body.replaceChildren();
	for (const host of document.querySelectorAll("ca-x-audit")) host.remove();
});

const { collectFocusStops, focusFindings } = await import("../../src/lib/testing/audit-focus.ts");

const viewport = { width: 390, height: 664 };

/** A Playwright-like page over the global DOM: Tab walks `fields` in order, `evaluate` runs in this realm. */
function pageOver(fields: HTMLElement[]) {
	let i = -1;
	return {
		evaluate: async (fn: (arg: unknown) => unknown, arg?: unknown) => fn(arg),
		keyboard: { press: async () => fields[++i % fields.length]?.focus() },
	};
}

/** A field at `y`; `moveTo` places it `afterFrames` frames after it takes focus, as WebKit reveals a focused field. */
function field(y: number, moveTo?: { y: number; afterFrames: number }) {
	const el = document.createElement("input");
	el.style.outline = "2px solid black";
	document.body.append(el);
	let top = y;
	el.getBoundingClientRect = () => new DOMRect(8, top, 200, 32);
	el.addEventListener("focus", () => {
		if (!moveTo) return;
		let n = moveTo.afterFrames;
		const tick = () => (--n ? requestAnimationFrame(tick) : (top = moveTo.y));
		requestAnimationFrame(tick);
	});
	return el;
}

async function offscreen(fields: HTMLElement[]) {
	const stops = await collectFocusStops(pageOver(fields), fields.length);
	return focusFindings({ viewport, stops }).filter((f) => f.rule === "focus-offscreen");
}

describe("collectFocusStops", () => {
	it("reads a field after focus has scrolled it into view", async () => {
		expect(await offscreen([field(20), field(1143, { y: 300, afterFrames: 2 })])).toEqual([]);
	});

	it("still reports a field that stays outside the viewport", async () => {
		const found = await offscreen([field(20), field(1143)]);
		expect(found.map((f) => f.message)).toEqual(["Tab 2 lands outside the viewport at 8,1143"]);
	});

	it("gives up on a field that never stops moving", async () => {
		const el = field(20);
		let y = 20;
		el.getBoundingClientRect = () => new DOMRect(8, ++y, 200, 32);
		const t0 = performance.now();
		await collectFocusStops(pageOver([el]), 1);
		expect(performance.now() - t0).toBeLessThan(1500);
	});
});

describe("collectFocusStops and the dev overlay (#1828)", () => {
	it("stops at the page's own controls: the overlay outside <body> is not a stop", async () => {
		const own = field(20);
		const host = document.documentElement.appendChild(document.createElement("ca-x-audit"));
		const panel = host.appendChild(document.createElement("button"));
		const stops = await collectFocusStops(pageOver([own, panel]), 4);
		expect(stops).toHaveLength(1);
		expect(stops.some((s) => s.selector.includes("ca-x-audit"))).toBe(false);
	});
});
