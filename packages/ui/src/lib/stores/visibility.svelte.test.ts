import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import CarouselHarness from "../components/Carousel/CarouselHarness.test.svelte";
import Toaster from "../components/Toast/Toaster.svelte";
import { toast } from "./toast.svelte.js";
import { pageVisibility } from "./visibility.svelte.js";

// #662: a page that goes to the background (another tab, a minimised webview, Cmd-Tab) stops spending
// time: timers of the kit stop counting, and when it comes back what was animating settles at its end
// instead of catching up in a burst. Chromium cannot hide the tab here, so the test sets the state the
// store reads and fires the event it listens to.
const html = document.documentElement;
let state: DocumentVisibilityState = "visible";
const set = (s: DocumentVisibilityState) => {
	state = s;
	document.dispatchEvent(new Event("visibilitychange"));
};
let stop = () => {};

beforeEach(() => {
	Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
	Object.defineProperty(document, "hidden", { configurable: true, get: () => state === "hidden" });
	state = "visible";
});
afterEach(() => {
	stop();
	vi.useRealTimers();
	for (const i of [...toast.items]) toast.remove(i.id);
	// @ts-expect-error restore the prototype getters
	delete document.visibilityState;
	// @ts-expect-error restore the prototype getters
	delete document.hidden;
});

describe("pageVisibility (#662)", () => {
	it("follows the page and marks <html> while hidden", () => {
		stop = pageVisibility.init();
		expect(pageVisibility.visible).toBe(true);
		set("hidden");
		expect(pageVisibility.visible).toBe(false);
		expect(html.hasAttribute("data-ca-hidden")).toBe(true);
		set("visible");
		expect(pageVisibility.visible).toBe(true);
		expect(html.hasAttribute("data-ca-hidden")).toBe(false);
	});

	it("on show, a finite animation settles at its end; an endless one keeps running", async () => {
		stop = pageVisibility.init();
		const a = document.createElement("div");
		const b = document.createElement("div");
		document.body.append(a, b);
		try {
			const finite = a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 10_000 });
			const endless = b.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: 1000,
				iterations: Infinity,
			});
			set("hidden");
			set("visible");
			expect(finite.playState).toBe("finished");
			expect(endless.playState).toBe("running");
		} finally {
			a.remove();
			b.remove();
		}
	});

	it("a toast does not run out while the page is hidden", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		await render(Toaster, {});
		toast.info("Saved", 1000);
		set("hidden");
		await vi.advanceTimersByTimeAsync(5000);
		expect(toast.items).toHaveLength(1);
		set("visible");
		await vi.advanceTimersByTimeAsync(990);
		expect(toast.items).toHaveLength(1);
		await vi.advanceTimersByTimeAsync(20);
		expect(toast.items).toHaveLength(0);
	});

	it("a carousel does not autoplay while the page is hidden", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(CarouselHarness, { autoplay: 300, loop: true });
		const current = () =>
			[...screen.container.querySelectorAll(".ca-carousel__dot")].findIndex((d) =>
				d.hasAttribute("aria-current")
			);
		await vi.advanceTimersByTimeAsync(300);
		expect(current()).toBe(1);
		set("hidden");
		await vi.advanceTimersByTimeAsync(3000);
		expect(current()).toBe(1);
		set("visible");
		await vi.advanceTimersByTimeAsync(300);
		expect(current()).toBe(2);
	});
});
