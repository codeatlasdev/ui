import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { VIEWPORTS } from "../../../../tests/viewports";
import { toast } from "../../stores/toast.svelte.js";
import { viewport } from "../../stores/viewport.svelte.js";
import Toaster from "./Toaster.svelte";

// #1108: floating layers keep clear of what covers the bottom of the screen. With the on-screen
// keyboard open, iOS keeps the layout viewport full height, so a toast at `bottom: 24px` sits behind
// the keyboard. Chromium has no keyboard: the visual viewport is a fake over the real layout viewport.
const html = document.documentElement;
const vv = Object.assign(new EventTarget(), { height: 0, offsetTop: 0, scale: 1 });
let stop = () => {};
async function visual(height: number) {
	vv.height = height;
	vv.dispatchEvent(new Event("resize"));
	const { promise, resolve } = Promise.withResolvers<void>();
	requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
	await promise;
}

beforeEach(async () => {
	await page.viewport(...VIEWPORTS.mobile);
	viewport.init()();
	Object.defineProperty(window, "visualViewport", { configurable: true, get: () => vv });
	stop = viewport.init();
	await visual(html.clientHeight);
});
afterEach(() => {
	stop();
	delete (window as { visualViewport?: unknown }).visualViewport;
	for (const t of [...toast.items]) toast.remove(t.id);
});

describe("Toaster and the keyboard (#1108)", () => {
	it("stacks above an open keyboard, then returns to its place", async () => {
		const screen = await render(Toaster, {});
		toast.success("Saved", 0);
		await expect.element(screen.getByRole("status")).toBeVisible();
		const stack = screen.container.querySelector(".ca-toaster") as HTMLElement;
		const restBottom = stack.getBoundingClientRect().bottom;
		const layout = html.clientHeight;
		await visual(layout - 336);
		// The keyboard covers everything below layout - 336.
		expect(stack.getBoundingClientRect().bottom).toBeLessThanOrEqual(layout - 336);
		await visual(layout);
		expect(stack.getBoundingClientRect().bottom).toBe(restBottom);
	});
});
