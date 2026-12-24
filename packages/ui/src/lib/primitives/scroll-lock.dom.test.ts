import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { scrollRestoreHead } from "../integrations/head/first-paint.js";
import { inPlaceOnLeave, lockScroll, pageScrollY } from "./scroll-lock.js";

const agent = navigator.userAgent;
beforeEach(() => {
	Object.defineProperty(navigator, "userAgent", { value: "iPhone", configurable: true });
	window.scrollTo(0, 1500);
});
afterEach(() => {
	Object.defineProperty(navigator, "userAgent", { value: agent, configurable: true });
	window.scrollTo(0, 0);
	sessionStorage.clear();
	history.scrollRestoration = "auto";
});
/** iOS: a pinned body leaves the document nothing to scroll. */
const pinned = () => window.scrollTo(0, 0);

describe("the position of a page locked on an iPhone (#2791)", () => {
	it("is the one the reader left, not the 0 the window says", () => {
		const unlock = lockScroll();
		pinned();
		expect(pageScrollY()).toBe(1500);
		unlock();
		expect(pageScrollY()).toBe(1500);
		window.scrollTo(0, 40);
		expect(pageScrollY()).toBe(40);
	});

	it("is what scrollRestoreHead() saves when the page is left with a layer open", () => {
		const script = scrollRestoreHead().match(/<script>([\s\S]*)<\/script>/)?.[1] as string;
		new Function("performance", script)({ getEntriesByType: () => [] });
		const unlock = lockScroll();
		pinned();
		window.dispatchEvent(new Event("pagehide"));
		expect(sessionStorage.getItem(`ca-scroll:${location.pathname}${location.search}`)).toBe("1500");
		unlock();
	});

	it("is pinned again when the visitor comes back, and only while a layer is open", () => {
		const stop = inPlaceOnLeave();
		const unlock = lockScroll();
		pinned();
		window.dispatchEvent(new Event("pagehide"));
		expect(window.scrollY).toBe(1500);
		window.dispatchEvent(new Event("pageshow"));
		expect(document.body.style.position).toBe("fixed");
		unlock();
		window.dispatchEvent(new Event("pageshow"));
		expect(document.body.style.position).toBe("");
		expect(window.scrollY).toBe(1500);
		stop();
	});
});
