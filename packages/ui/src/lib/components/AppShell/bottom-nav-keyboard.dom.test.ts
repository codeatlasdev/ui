import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { readFileSync } from "node:fs";
import { House } from "@lucide/svelte";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { viewport } from "../../stores/viewport.svelte.ts";
import BottomNav from "./BottomNav.svelte";

// Downloaded as the keyboard opens: here before the first test, or one that is late takes up the next test's keyboard.
await Promise.all([
	import("../../actions/page-return.js"),
	import("../../actions/keyboard-page.js"),
]);

const sheet = new URL("./bottom-nav-keyboard.css", import.meta.url);
const realMatchMedia = window.matchMedia;
let coarse = true;
let size = { width: 400, layout: 800, visual: 800 };
class Visual extends EventTarget {
	offsetTop = 0;
	scale = 1;
	get height() {
		return size.visual;
	}
}
let visual: Visual;

beforeEach(() => {
	coarse = true;
	size = { width: 400, layout: 800, visual: 800 };
	visual = new Visual();
	Object.defineProperty(window, "visualViewport", { value: visual, configurable: true });
	const html = document.documentElement;
	Object.defineProperty(html, "clientHeight", { get: () => size.layout, configurable: true });
	Object.defineProperty(html, "clientWidth", { get: () => size.width, configurable: true });
	window.matchMedia = (q: string) =>
		q === "(pointer: coarse)" ? ({ matches: coarse } as MediaQueryList) : realMatchMedia(q);
});
afterEach(() => {
	// The keyboard closes: those modules remember an open one.
	size = { width: 400, layout: 800, visual: 800 };
	visual.dispatchEvent(new Event("resize"));
	viewport.init()();
	window.matchMedia = realMatchMedia;
	Reflect.deleteProperty(window, "visualViewport");
	Reflect.deleteProperty(document.documentElement, "clientHeight");
	Reflect.deleteProperty(document.documentElement, "clientWidth");
	document.head.querySelector("style[data-test]")?.remove();
});

const keyboard = () => document.querySelector("nav[data-ca-keyboard]") !== null;
const frame = () => new Promise((done) => requestAnimationFrame(() => done(undefined)));
/** Resizes the faked viewports, as the browser does, and lets the store measure. */
async function resize(next: Partial<typeof size>) {
	Object.assign(size, next);
	visual.dispatchEvent(new Event("resize"));
	await frame();
	await frame();
}
function setup() {
	const style = document.head.appendChild(document.createElement("style"));
	style.dataset.test = "";
	// happy-dom does not apply rules inside `@layer`: the sheet is read without it.
	style.textContent = readFileSync(sheet, "utf8").replace(
		/@layer[^;{]*;|@layer[^{]*\{|\}\s*$/g,
		""
	);
	const { container } = render(BottomNav, {
		modules: [{ id: "a", label: "A", icon: House, basePath: "/a", items: [] }],
	});
	const input = container.appendChild(document.createElement("input"));
	const nav = container.querySelector("nav") as HTMLElement;
	return { input, nav };
}
const hidden = (nav: HTMLElement) => {
	nav.classList.toggle("restyle"); // happy-dom keeps a computed style until the element itself changes
	return getComputedStyle(nav).display === "none";
};
const released = () => {
	document.documentElement.classList.toggle("restyle");
	const height = getComputedStyle(document.documentElement).getPropertyValue("--ca-bottom-nav-h");
	return height.trim() === "0px";
};

describe("BottomNav and the on-screen keyboard (#2316)", () => {
	it("hides when the layout viewport shrinks with the keyboard, and comes back", async () => {
		const { input, nav } = setup();
		await frame();
		input.focus();
		await resize({ layout: 500, visual: 500 });
		await until(keyboard);
		expect(hidden(nav)).toBe(true);
		expect(released()).toBe(true);
		await resize({ layout: 800, visual: 800 });
		expect(keyboard()).toBe(false);
		expect(hidden(nav)).toBe(false);
		expect(released()).toBe(false);
	});

	it("hides when only the visual viewport shrinks (iOS)", async () => {
		const { input, nav } = setup();
		input.focus();
		await resize({ visual: 500 });
		await until(keyboard);
		expect(hidden(nav)).toBe(true);
	});

	it("puts the page back where the tap found it, not where the browser had moved it (Android)", async () => {
		const { input, nav } = setup();
		await frame();
		const at = (y: number) =>
			Object.defineProperty(window, "scrollY", { value: y, configurable: true });
		const scroll = spyOn(window, "scrollTo").mockImplementation(() => {});
		const html = document.documentElement;
		Object.defineProperty(html, "scrollHeight", { value: 2000, configurable: true });
		at(548);
		input.dispatchEvent(new Event("pointerdown", { bubbles: true }));
		input.focus();
		at(468);
		const listens = spyOn(visual, "addEventListener");
		await resize({ layout: 500, visual: 500 });
		expect(hidden(nav)).toBe(true);
		// The part that puts it back is downloaded as the keyboard opens.
		await until(() => listens.mock.calls.length > 0);
		await resize({ layout: 800, visual: 800 });
		const tops = scroll.mock.calls.map(([o]) => (o as ScrollToOptions).top);
		scroll.mockRestore();
		Reflect.deleteProperty(html, "scrollHeight");
		expect(tops[0]).toBe(548);
	});

	it("ignores a height drop with no field focused", async () => {
		setup();
		await frame();
		await resize({ layout: 500, visual: 500 });
		expect(keyboard()).toBe(false);
	});

	it("ignores a rotation", async () => {
		const { input } = setup();
		await frame();
		input.focus();
		await resize({ width: 800, layout: 400, visual: 400 });
		expect(keyboard()).toBe(false);
	});

	it("ignores a desktop window resize", async () => {
		coarse = false;
		const { input } = setup();
		await frame();
		input.focus();
		await resize({ layout: 500, visual: 500 });
		expect(keyboard()).toBe(false);
	});

	it("the viewport store sees the same keyboard (`data-ca-keyboard`)", async () => {
		const { input } = setup();
		viewport.init();
		await frame();
		input.focus();
		await resize({ layout: 500, visual: 500 });
		await until(() => viewport.keyboardOpen);
		expect(document.documentElement.hasAttribute("data-ca-keyboard")).toBe(true);
	});
});
