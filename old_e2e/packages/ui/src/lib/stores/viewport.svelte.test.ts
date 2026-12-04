import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import { VIEWPORTS } from "../../../tests/viewports";
import MobilePane from "../components/MobilePane/MobilePane.test.svelte";
import Sheet from "../components/Sheet/Sheet.test.svelte";
import { viewport } from "./viewport.svelte.js";

// Chromium has no on-screen keyboard and no floating browser bar, so the visual viewport is a fake
// with the fields the store reads; the layout viewport (clientHeight) stays the real one.
const html = document.documentElement;
const vv = Object.assign(new EventTarget(), { height: 0, offsetTop: 0, scale: 1 });
let stop = () => {};

/** Moves the fake visual viewport and waits for the store's frame. */
async function visual(height: number, offsetTop = 0) {
	vv.height = height;
	vv.offsetTop = offsetTop;
	vv.dispatchEvent(new Event("resize"));
	const { promise, resolve } = Promise.withResolvers();
	requestAnimationFrame(() => requestAnimationFrame(resolve));
	await promise;
}

const rect = (sel: string) => (document.querySelector(sel) as HTMLElement).getBoundingClientRect();

beforeEach(async () => {
	await page.viewport(VIEWPORTS.mobile[0], VIEWPORTS.mobile[1]);
	viewport.init()(); // detach from the real visual viewport if a component started it
	Object.defineProperty(window, "visualViewport", { configurable: true, get: () => vv });
	vv.height = html.clientHeight;
	vv.offsetTop = 0;
	stop = viewport.init();
	await visual(html.clientHeight);
});

afterEach(() => {
	stop();
	delete (window as { visualViewport?: unknown }).visualViewport;
});

describe("viewport store (#1109, #1352)", () => {
	it("calls a 120px shrink a keyboard and 100px browser chrome", async () => {
		const layout = html.clientHeight;
		await visual(layout - 100);
		expect(viewport.keyboardOpen).toBe(false);
		expect(html.hasAttribute("data-ca-keyboard")).toBe(false);
		await visual(layout - 120);
		expect(viewport.keyboardOpen).toBe(true);
		expect(html.hasAttribute("data-ca-keyboard")).toBe(true);
	});

	it("keeps the keyboard open while iOS pans the visual viewport to its edge", async () => {
		const layout = html.clientHeight;
		await visual(layout - 336, 336);
		expect(viewport.keyboardOpen).toBe(true);
		expect(html.style.getPropertyValue("--ca-app-h")).toBe(`${layout - 336}px`);
		expect(html.style.getPropertyValue("--ca-app-top")).toBe("336px");
	});

	it("starts from the CSS value, so the first paint has the height the store writes", async () => {
		stop();
		const probe = document.createElement("div");
		probe.className = "ca-probe";
		probe.setAttribute("style", "position:fixed;height:var(--ca-app-h)");
		document.body.append(probe);
		const before = probe.getBoundingClientRect().height;
		stop = viewport.init();
		await visual(html.clientHeight);
		expect(before).toBe(html.clientHeight);
		expect(probe.getBoundingClientRect().height).toBe(before);
		probe.remove();
	});
});

describe("full-screen layers follow the visual viewport (#1352, #1333)", () => {
	it("MobilePane is the visual viewport box, with no keyboard padding on top", async () => {
		const screen = await render(MobilePane);
		await screen.getByRole("button", { name: "Open pane" }).click();
		await expect.element(page.getByRole("dialog")).toBeVisible();
		const layout = html.clientHeight;
		// Keyboard up, not panned: the pane ends where the keyboard starts and is not padded again.
		await visual(layout - 336);
		expect(rect(".ca-mobile-pane").bottom).toBe(layout - 336);
		expect(
			getComputedStyle(document.querySelector(".ca-mobile-pane") as Element).paddingBottom
		).toBe("0px");
		// Panned to the keyboard edge: the pane moves with the visual viewport.
		await visual(layout - 336, 200);
		expect(rect(".ca-mobile-pane").top).toBe(200);
		expect(rect(".ca-mobile-pane").height).toBe(layout - 336);
	});

	it("Sheet sits on a floating bottom bar, not behind it", async () => {
		const screen = await render(Sheet);
		await screen.getByRole("button", { name: "Open sheet" }).click();
		await expect.element(page.getByRole("dialog")).toBeVisible();
		await settled();
		const layout = html.clientHeight;
		await visual(layout - 80);
		expect(viewport.keyboardOpen).toBe(false);
		expect(rect("dialog.ca-sheet").bottom).toBe(layout - 80);
		expect(rect("dialog.ca-sheet").height).toBeLessThanOrEqual(Math.min((layout - 80) * 0.88, 720));
	});
});
