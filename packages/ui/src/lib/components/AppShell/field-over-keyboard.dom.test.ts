import { afterEach, beforeEach, expect, it, mock, spyOn } from "bun:test";
import { raise } from "./field-over-keyboard.ts";

let visual: EventTarget & { height: number; offsetTop: number };
beforeEach(() => {
	visual = Object.assign(new EventTarget(), { height: 440, offsetTop: 0 });
	Object.defineProperty(window, "visualViewport", { value: visual, configurable: true });
	Object.defineProperty(document.documentElement, "clientHeight", {
		value: 800,
		configurable: true,
	});
	document.documentElement.setAttribute("data-ca-nav-away", "");
	document.body.innerHTML = "<input />";
});
afterEach(() => {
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
it("scrolls the last field over the keyboard, and takes the room back when it closes", () => {
	const scroll = focusAt(764);
	raise();
	expect(document.body.style.paddingBottom).toBe("360px");
	expect(scroll).toHaveBeenCalledWith({ top: 368, behavior: "instant" });
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("360px");
	document.documentElement.removeAttribute("data-ca-nav-away");
	visual.dispatchEvent(new Event("resize"));
	expect(document.body.style.paddingBottom).toBe("");
});

it("leaves alone a field that is seen, and a page Android has shortened", () => {
	const scroll = focusAt(200);
	raise();
	visual.height = 800;
	raise();
	expect(scroll).not.toHaveBeenCalled();
	expect(document.body.style.paddingBottom).toBe("");
});
