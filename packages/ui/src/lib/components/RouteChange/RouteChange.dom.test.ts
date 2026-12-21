import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RouteChange from "./RouteChange.svelte";

// #1885: what SvelteKit does after a client-side navigation (scroll, focus, announcement), for any other router.
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const spoken = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";

let main: HTMLElement;
afterEach(() => {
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
});
