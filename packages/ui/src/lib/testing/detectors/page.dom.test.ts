import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectPage, type PageLike } from "./page.ts";

// #1870: a virtual list gives its rows their new height a few frames after the root font size changes (a
// ResizeObserver, then a frame of its own). `detectPage` measures text-zoom once the layout has stopped moving.
// happy-dom lays nothing out: the two rows below overlap until the zoomed layout has settled, `staleFrames`
// animation frames after the zoom (a frame for the observer, then the list's own; the frames are counted, since
// happy-dom runs them as fast as it can).
afterEach(() => {
	mock.restore();
	document.documentElement.style.removeProperty("font-size");
	document.body.replaceChildren();
});

function rows(staleFrames: number) {
	document.body.innerHTML = `<main>${["a", "b"].map((id) => `<button id="${id}" style="opacity:1;display:block">Row ${id}</button>`).join("")}</main>`;
	const [a, b] = ["a", "b"].map((id) => document.getElementById(id) as Element);
	let frame = 0;
	const raf = window.requestAnimationFrame.bind(window);
	spyOn(window, "requestAnimationFrame").mockImplementation((cb) =>
		raf((t) => {
			frame++;
			cb(t);
		})
	);
	let settledAt = -1;
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		const zoomed = document.documentElement.style.getPropertyValue("font-size") !== "";
		if (!zoomed) settledAt = -1;
		else if (settledAt < 0) settledAt = frame + staleFrames;
		const stale = zoomed && frame < settledAt;
		if (this === a) return new DOMRect(16, 100, 200, 44);
		if (this === b) return new DOMRect(16, stale ? 120 : 160, 200, 44);
		return new DOMRect(0, 0, 1000, 2000);
	});
}

describe("detectPage text-zoom (#1870)", () => {
	it("reports no overlap that is gone once the layout has settled", async () => {
		rows(2);
		const found = await detectPage(window, { only: ["text-zoom"] });
		expect(found.map((f) => f.message)).toEqual([]);
	});

	it("still reports an overlap the settled layout keeps", async () => {
		rows(Number.POSITIVE_INFINITY);
		const found = await detectPage(window, { only: ["text-zoom"] });
		expect(found.map((f) => f.message)).toEqual([
			"text overlap button«Row a» × button«Row b» (root font size x2)",
		]);
	});
});

// #1871: putting `prefers-reduced-motion` back gives the page's entrance animations their `animation` again, and
// they play from the start. `detectPage` returns once the page is at rest again. The fake page runs the code in
// this window and, like a browser, starts the animations when the media is restored; happy-dom has no
// `document.getAnimations`, so the page's list is kept here.
let running: Animation[] = [];
afterEach(() => {
	running = [];
	document.body.replaceChildren();
});

function fakePage(): PageLike {
	const el = document.body.appendChild(document.createElement("div"));
	Object.defineProperty(document, "getAnimations", {
		value: () => running.filter((a) => a.playState === "running"),
		configurable: true,
	});
	return {
		evaluate: async (fn, arg) => fn(arg as never),
		keyboard: { press: async () => {} },
		emulateMedia: async ({ reducedMotion }) => {
			if (reducedMotion !== null) return;
			running = [
				el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }),
				el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000, iterations: Infinity }),
			];
		},
	};
}

describe("detectPage reduced-motion (#1871)", () => {
	it("returns with the replayed entrance animations finished", async () => {
		await detectPage(fakePage(), { only: ["reduced-motion"] });
		expect(running.map((a) => a.playState)).toEqual(["finished", "running"]);
	});
});

// #1828: the shape of a Playwright `Page` (its `evaluate` is two generic overloads), passed as is: no cast.
type PageFunction<Arg, R> = string | ((arg: Arg) => R | Promise<R>);
interface PlaywrightShapedPage {
	evaluate<R, Arg>(fn: PageFunction<Arg, R>, arg: Arg): Promise<R>;
	evaluate<R>(fn: PageFunction<void, R>, arg?: unknown): Promise<R>;
	keyboard: { press(key: string, options?: { delay?: number }): Promise<void> };
	emulateMedia(options?: {
		media?: "screen" | "print" | null;
		reducedMotion?: "reduce" | "no-preference" | null;
	}): Promise<void>;
}

describe("detectPage takes a Playwright Page (#1828)", () => {
	it("accepts the overloaded evaluate of a real Page without a cast", async () => {
		const fake = fakePage();
		const page: PlaywrightShapedPage = {
			evaluate: (async (fn: (arg: unknown) => unknown, arg?: unknown) =>
				fn(arg)) as PlaywrightShapedPage["evaluate"],
			keyboard: { press: async () => {} },
			emulateMedia: async (o) => fake.emulateMedia?.({ reducedMotion: o?.reducedMotion }),
		};
		await detectPage(page, { only: ["reduced-motion"] });
		expect(running.map((a) => a.playState)).toEqual(["finished", "running"]);
	});
});
