import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import PageLibrary from "./PageLibrary.test.svelte";
import { detectPage } from "./page.js";

// #1619: a screen of the library's own components, with long realistic content, must come out of the
// text-zoom and text-spacing detectors with nothing owned by the library.
afterEach(async () => {
	document.documentElement.removeAttribute("style");
	await page.viewport(414, 896);
});

const ONLY = { only: ["text-zoom", "text-spacing"] };
/**
 * Column widths from a phone (320 px, less the page padding) to a wide card: a label that just fits at one of
 * them is cut by the probe. A KPI number never breaks (#1157), so under a doubled text size it needs about
 * 270 px of card; below that no wrapping can save it and the sweep stops.
 */
const WIDTHS = Array.from({ length: 46 }, (_, i) => 280 + i * 8);

describe("text probes on the library (#1619)", () => {
	it("leaves nothing of the library cut", async () => {
		await page.viewport(1280, 800);
		const cut = new Set<string>();
		for (const width of WIDTHS) {
			const screen = await render(PageLibrary, { width });
			await settled();
			for (const f of await detectPage(window, ONLY))
				if (f.owner === "library") cut.add(`${width} ${f.rule} ${f.message}`);
			screen.unmount();
		}
		expect([...cut].sort()).toEqual([]);
	});

	it("still catches a clipped custom element", async () => {
		await page.viewport(1280, 800);
		const screen = await render(PageLibrary, { clipped: true });
		await settled();
		const found = await detectPage(window, ONLY);
		screen.unmount();
		expect(found.filter((f) => f.owner === "app").map((f) => f.rule)).toContain("text-zoom");
	});
});
