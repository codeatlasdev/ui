import { afterEach, beforeEach, describe, expect, it, jest, spyOn } from "bun:test";

// Of its own: another file may have left a keyboard open in the shared one.
const fresh = "./page-return.ts?fresh=1";
const { follow } = (await import(fresh)) as typeof import("./page-return.ts");

// Android's browser leaves the page 80 px higher when the keyboard closes, and the bottom bar comes back under it (#2876).
const html = document.documentElement;
let visual: EventTarget;
let grown: (() => void) | undefined;
const RealObserver = globalThis.ResizeObserver;
let field: HTMLInputElement;
let scroll: ReturnType<typeof spyOn<Window & typeof globalThis, "scrollTo">>;
const set = (on: object, name: string, value: unknown) =>
	Object.defineProperty(on, name, { value, configurable: true });
const close = () => {
	html.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
};
const tops = () => scroll.mock.calls.map(([o]) => (o as ScrollToOptions).top);

beforeEach(() => {
	jest.useFakeTimers();
	globalThis.ResizeObserver = class {
		constructor(run: () => void) {
			grown = run;
		}
		observe() {}
		disconnect() {
			grown = undefined;
		}
	} as unknown as typeof ResizeObserver;
	visual = new EventTarget();
	set(window, "visualViewport", visual);
	set(html, "clientHeight", 471);
	set(html, "scrollHeight", 1220);
	field = document.body.appendChild(document.createElement("input"));
	field.focus();
	html.setAttribute("data-ca-nav-away", "");
	scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
	close();
	jest.runAllTimers();
	jest.useRealTimers();
	globalThis.ResizeObserver = RealObserver;
	scroll.mockRestore();
	document.body.replaceChildren();
	history.replaceState(null, "", "/");
	for (const name of ["clientHeight", "scrollHeight"]) Reflect.deleteProperty(html, name);
	Reflect.deleteProperty(window, "visualViewport");
});

describe("the page after Android's keyboard", () => {
	it("is where it was before it opened", () => {
		follow(548);
		visual.dispatchEvent(new Event("resize"));
		expect(tops()).toEqual([]);
		close();
		expect(tops()).toEqual([548]);
	});

	it("is asked for once however often the viewport changes", () => {
		follow(548);
		follow(700);
		close();
		expect(tops()).toEqual([548]);
	});

	it("is held there when the browser takes its toolbar back a frame later", () => {
		follow(548);
		close();
		visual.dispatchEvent(new Event("resize"));
		expect(tops()).toEqual([548, 548]);
		jest.advanceTimersByTime(300);
		visual.dispatchEvent(new Event("resize"));
		expect(tops()).toEqual([548, 548]);
	});

	it("is brought there again once the bar has its room, unless the reader scrolled since", () => {
		follow(548);
		close();
		grown?.();
		expect(tops()).toEqual([548, 548]);
		window.dispatchEvent(new Event("touchmove"));
		grown?.();
		expect(tops()).toEqual([548, 548]);
	});

	for (const [who, act] of [
		["left the page", () => history.replaceState(null, "", "/other")],
		["saw the field go", () => field.remove()],
	] as const)
		it(`is left alone when the reader ${who}`, () => {
			follow(548);
			act();
			close();
			expect(tops()).toEqual([]);
		});

	// Left alone, it stayed where Chromium had put it: 136 px above its end (#2882).
	for (const [where, y, top] of [
		["where the reader scrolled it", 98, 98],
		["at its end when that place is gone", 718, 548],
	] as const)
		it(`is ${where}`, () => {
			follow(300);
			window.dispatchEvent(new Event("touchmove"));
			set(window, "scrollY", y);
			window.dispatchEvent(new Event("scroll"));
			set(html, "clientHeight", 728);
			set(html, "scrollHeight", 1276);
			close();
			expect(tops()).toEqual([top]);
		});

	it("is where another field was, not where the first one was tapped", () => {
		follow(548);
		(document.body.appendChild(field.cloneNode()) as HTMLElement).focus();
		set(window, "scrollY", 120);
		window.dispatchEvent(new Event("scroll"));
		close();
		expect(tops()).toEqual([120]);
	});
});
