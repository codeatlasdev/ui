import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "./route-link.ts";
import App from "./spa-app.test.svelte";

// #1885 acceptance: a plain app navigates between two routes without reloading the document (a `window` marker
// survives), and each navigation lands on the new page with focus on `#main`.
const marked = window as unknown as { spaMarker?: number };
afterEach(() => {
	setRouter(null);
	history.replaceState({}, "", "/");
	delete marked.spaMarker;
});

const plain = (el: Element) =>
	el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));

describe("SPA recipe without SvelteKit (#1885)", () => {
	it("goes to /users and back through the app's own link and the back link, keeping the document", async () => {
		const scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
		history.replaceState({}, "", "/");
		marked.spaMarker = 42;
		const { container } = render(App);
		expect(plain(container.querySelector("a[data-own]")!)).toBe(false);
		await until(() => container.querySelector("h1")?.textContent === "Users");
		expect(location.pathname).toBe("/users");
		await until(() => document.activeElement?.id === "main");
		// The page's own back link (`PageShell backHref`), not the shell's Dashboard item.
		expect(plain(container.querySelector('.ca-page-shell a[href="/"]')!)).toBe(false);
		await until(() => container.querySelector("h1")?.textContent === "Dashboard");
		expect(location.pathname).toBe("/");
		expect(marked.spaMarker).toBe(42);
		scroll.mockRestore();
	});
});
