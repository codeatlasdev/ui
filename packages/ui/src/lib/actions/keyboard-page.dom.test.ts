import { afterEach, beforeEach, expect, it, jest, mock, spyOn } from "bun:test";

// Of its own: another file may have left a keyboard open in the shared one.
const fresh = "./keyboard-page.ts?fresh=1";
const { raise } = (await import(fresh)) as typeof import("./keyboard-page.ts");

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
	jest.useRealTimers();
	mock.restore();
	Reflect.deleteProperty(window, "visualViewport");
	Reflect.deleteProperty(document.documentElement, "clientHeight");
	document.documentElement.removeAttribute("data-ca-nav-away");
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
	raise();
	jest.advanceTimersByTime(0);
	expect(document.body.style.paddingBottom).toBe("360px");
	expect(scroll).toHaveBeenCalledWith({ top: 368, behavior: "instant" });
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("360px");
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("");
});

// iOS had moved the page too: its box counts from the top of what is seen, and the pan was taken off twice.
it("reads a field iOS has already shown as shown", () => {
	const scroll = focusAt(300);
	visual.pageTop = 280;
	Object.defineProperty(window, "scrollY", { value: 280, configurable: true });
	raise();
	looks();
	Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(scroll).not.toHaveBeenCalled();
});

it("leaves alone a field that is seen, and a page Android has shortened", () => {
	const scroll = focusAt(200);
	raise();
	looks();
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	visual.height = 800;
	raise();
	looks();
	expect(scroll).not.toHaveBeenCalled();
	expect(document.body.style.paddingBottom).toBe("");
});
