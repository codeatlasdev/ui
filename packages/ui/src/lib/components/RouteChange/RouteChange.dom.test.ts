import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { lockScroll } from "../../primitives/scroll-lock.ts";
import RouteChange from "./RouteChange.svelte";

// #1885: what SvelteKit does after a client-side navigation (scroll, focus, announcement), for any other router.
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const spoken = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";

const { scrollY: realScrollY } = Object.getOwnPropertyDescriptors(window);

let main: HTMLElement;
afterEach(() => {
	Object.defineProperty(window, "scrollY", realScrollY);
	main?.remove();
	document.title = "";
});

function page(title: string) {
	main?.remove();
	main = Object.assign(document.createElement("div"), { id: "main" });
	document.body.append(main);
	document.title = title;
}

describe("RouteChange (#1885)", () => {
	it("does nothing on the first path, then announces, focuses main and scrolls to the top", async () => {
		const scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
		page("Home");
		const { rerender } = render(RouteChange, { pathname: "/" });
		await frame();
		expect(scroll).not.toHaveBeenCalled();
		expect(document.activeElement).not.toBe(main);
		page("Orders");
		await rerender({ pathname: "/orders" });
		await until(() => spoken() === "Orders");
		expect(document.activeElement).toBe(main);
		expect(main.getAttribute("tabindex")).toBe("-1");
		expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
		scroll.mockRestore();
	});

	it("Back returns to where the page was left; a new link goes to the top", async () => {
		const scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
		page("List");
		const { rerender } = render(RouteChange, { pathname: "/list", prefix: "Navigated to" });
		Object.defineProperty(window, "scrollY", { configurable: true, value: 640 });
		window.dispatchEvent(new Event("scroll"));
		Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
		page("Item");
		await rerender({ pathname: "/list/7" });
		await until(() => spoken() === "Navigated to Item");
		window.dispatchEvent(new PopStateEvent("popstate"));
		page("List");
		await rerender({ pathname: "/list" });
		await until(() => spoken() === "Navigated to List");
		expect(scroll).toHaveBeenLastCalledWith({ top: 640, behavior: "instant" });
		await rerender({ pathname: "/list/8" });
		await frame();
		expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
		scroll.mockRestore();
	});

	it("a menu of the layout, closed after the route changed, leaves the new page at its top (#2791)", async () => {
		const agent = navigator.userAgent;
		Object.defineProperty(navigator, "userAgent", { configurable: true, value: "iPhone" });
		page("List");
		const { rerender } = render(RouteChange, { pathname: "/list" });
		window.scrollTo(0, 640);
		const unlock = lockScroll();
		page("Item");
		await rerender({ pathname: "/list/7" });
		await until(() => spoken() === "Item");
		unlock();
		expect(window.scrollY).toBe(0);
		Object.defineProperty(navigator, "userAgent", { configurable: true, value: agent });
	});

	it("a menu open over the page does not lose its position on an iPhone (#2791)", async () => {
		const agent = navigator.userAgent;
		const at = (value: number) =>
			Object.defineProperty(window, "scrollY", { configurable: true, value });
		Object.defineProperty(navigator, "userAgent", { configurable: true, value: "iPhone" });
		const scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
		page("List");
		const { rerender } = render(RouteChange, { pathname: "/list" });
		at(640);
		window.dispatchEvent(new Event("scroll"));
		// The lock pins the body: the page reads 0 and says it scrolled.
		const unlock = lockScroll();
		at(0);
		window.dispatchEvent(new Event("scroll"));
		page("Item");
		await rerender({ pathname: "/list/7" });
		unlock();
		await until(() => spoken() === "Item");
		window.dispatchEvent(new PopStateEvent("popstate"));
		page("List");
		await rerender({ pathname: "/list" });
		await until(() => spoken() === "List");
		expect(scroll).toHaveBeenLastCalledWith({ top: 640, behavior: "instant" });
		scroll.mockRestore();
		Object.defineProperty(navigator, "userAgent", { configurable: true, value: agent });
	});
});
