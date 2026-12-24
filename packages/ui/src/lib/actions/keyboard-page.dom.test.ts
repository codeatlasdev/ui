import { afterEach, beforeEach, expect, it, jest, mock, spyOn } from "bun:test";

// Of its own: another file may have left a keyboard open in the shared one.
const fresh = "./keyboard-page.ts?fresh=1";
const { follow } = (await import(fresh)) as typeof import("./keyboard-page.ts");

let visual: EventTarget & { height: number; pageTop: number };
beforeEach(() => {
	jest.useFakeTimers();
	visual = Object.assign(new EventTarget(), { height: 440, pageTop: 0 });
	Object.defineProperty(window, "visualViewport", { value: visual, configurable: true });
	Object.defineProperty(document.documentElement, "clientHeight", {
		value: 800,
		configurable: true,
	});
	document.documentElement.setAttribute("data-ca-nav-away", "");
	document.body.innerHTML = "<input />";
});
afterEach(() => {
	// The keyboard closes: the module remembers an open one.
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	jest.useRealTimers();
	mock.restore();
	// No layout here: the end of the page is above its start, and that is where it was put.
	window.scrollTo(0, 0);
	Reflect.deleteProperty(window, "visualViewport");
	Reflect.deleteProperty(document.documentElement, "clientHeight");
	document.body.style.paddingBottom = "";
});
const focusAt = (top: number) => {
	const field = document.querySelector("input") as HTMLInputElement;
	spyOn(field, "getBoundingClientRect").mockReturnValue(new DOMRect(0, top, 300, 20));
	field.focus();
	return spyOn(window, "scrollBy").mockImplementation(() => {});
};

// #2872: at the end of the page there was nothing left to scroll, and the last field stayed under the keyboard.
const looks = () => jest.advanceTimersByTime(1000);

// #2872: at the end of the page there was nothing left to scroll, and the last field stayed under the keyboard.
it("scrolls the last field over the keyboard, and takes the room back when it closes", () => {
	const scroll = focusAt(764);
	follow();
	jest.advanceTimersByTime(0);
	expect(document.body.style.paddingBottom).toBe("360px");
	expect(scroll).toHaveBeenCalledWith({ top: 368, behavior: "instant" });
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("360px");
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("");
});

// iOS leaves the page scrolled past its end until the next touch, which then jumps.
it("puts the page back inside its end when the room goes", () => {
	focusAt(764);
	follow();
	looks();
	const to = spyOn(window, "scrollTo").mockImplementation(() => {});
	const html = document.documentElement;
	Object.defineProperty(html, "scrollHeight", { value: 1310, configurable: true });
	Object.defineProperty(window, "scrollY", { value: 805, configurable: true });
	html.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	Reflect.deleteProperty(html, "scrollHeight");
	Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
	expect(to).toHaveBeenCalledWith({ top: 510, behavior: "instant" });
});

// iOS had moved the page too: its box counts from the top of what is seen, and the pan was taken off twice.
it("reads a field iOS has already shown as shown", () => {
	const scroll = focusAt(300);
	visual.pageTop = 280;
	Object.defineProperty(window, "scrollY", { value: 280, configurable: true });
	follow();
	looks();
	Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(scroll).not.toHaveBeenCalled();
});

it("leaves alone a field that is seen, and a page Android has shortened", () => {
	const scroll = focusAt(200);
	follow();
	looks();
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	visual.height = 800;
	follow();
	looks();
	expect(scroll).not.toHaveBeenCalled();
	expect(document.body.style.paddingBottom).toBe("");
});

// iOS still tells heights on the way down: with no field left, the page itself was read as one, and kept the room.
it("makes no room for the page itself while the keyboard leaves", () => {
	const scroll = focusAt(764);
	follow();
	looks();
	scroll.mockClear();
	(document.activeElement as HTMLElement).blur();
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("");
	document.documentElement.setAttribute("data-ca-nav-away", "");
	spyOn(document.body, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 390, 1310));
	follow();
	looks();
	expect(document.body.style.paddingBottom).toBe("");
	expect(scroll).not.toHaveBeenCalled();
});

// Measured on a loaded machine: iOS moved the page after the first look, on top of ours, and the field went to the top.
it("takes back its own scroll when iOS moved the page as well", () => {
	const field = document.querySelector("input") as HTMLInputElement;
	const scroll = focusAt(764);
	follow();
	jest.advanceTimersByTime(0);
	expect(scroll).toHaveBeenLastCalledWith({ top: 368, behavior: "instant" });
	spyOn(field, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 64, 300, 20));
	jest.advanceTimersByTime(300);
	expect(scroll).toHaveBeenLastCalledWith({ top: -332, behavior: "instant" });
});

it("looks again after the keyboard has left: iOS moves the page once more", () => {
	focusAt(764);
	follow();
	looks();
	const to = spyOn(window, "scrollTo").mockImplementation(() => {});
	const html = document.documentElement;
	Object.defineProperty(html, "scrollHeight", { value: 1310, configurable: true });
	html.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(to).not.toHaveBeenCalled();
	Object.defineProperty(window, "scrollY", { value: 805, configurable: true });
	jest.advanceTimersByTime(400);
	Reflect.deleteProperty(html, "scrollHeight");
	Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
	expect(to).toHaveBeenCalledWith({ top: 510, behavior: "instant" });
});

// The bottom bar leaves with the keyboard open and the page gets shorter: the reader at its end was left 90 px short (#2874).
for (const [where, from, to] of [
	["at the end", 420, 510],
	["higher up", 200, undefined],
] as const)
	it(`a reader ${where} of the page is there again when the keyboard closes`, () => {
		focusAt(200);
		const html = document.documentElement;
		const set = (on: object, name: string, value: number) =>
			Object.defineProperty(on, name, { value, configurable: true });
		set(html, "scrollHeight", 1220);
		set(window, "scrollY", from);
		visual.pageTop = from;
		follow();
		looks();
		let frame: FrameRequestCallback = () => {};
		spyOn(globalThis, "requestAnimationFrame").mockImplementation((run) => ((frame = run), 0));
		const scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
		(document.activeElement as HTMLElement).blur();
		frame(0);
		set(html, "scrollHeight", 1310);
		visual.dispatchEvent(new Event("resize"));
		looks();
		Reflect.deleteProperty(html, "scrollHeight");
		set(window, "scrollY", 0);
		expect(scroll.mock.calls.map(([o]) => (o as ScrollToOptions).top)).toEqual(
			to === undefined ? [] : [to]
		);
	});
