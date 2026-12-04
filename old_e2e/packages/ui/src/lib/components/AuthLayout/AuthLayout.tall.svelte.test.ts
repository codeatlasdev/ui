import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./AuthLayoutTall.test.svelte";

// #1351: beside a form taller than the screen, the context column stays at the top and follows the
// scroll, never centred against the whole form (its title half a page down, the top of the column empty).
describe("AuthLayout panel beside a long form (#1351)", () => {
	it("shows the panel content on load and keeps it in view while the form scrolls", async () => {
		await page.viewport(1440, 900);
		await render(Harness);
		const panel = document.querySelector(".probe-panel") as HTMLElement;
		const inView = () => {
			const r = panel.getBoundingClientRect();
			return r.top >= 0 && r.bottom <= window.innerHeight;
		};
		expect(document.documentElement.scrollHeight).toBeGreaterThan(window.innerHeight * 1.5);
		expect(inView()).toBe(true);
		window.scrollTo(0, document.documentElement.scrollHeight);
		await expect.poll(inView).toBe(true);
		window.scrollTo(0, 0);
	});
});
