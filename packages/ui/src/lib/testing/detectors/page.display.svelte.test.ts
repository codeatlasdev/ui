import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import PageDisplay from "./PageDisplay.test.svelte";
import { detectPage } from "./page.js";

// #1657: the display components, with long realistic pt-BR content, must come out of the text-zoom and
// text-spacing detectors with nothing owned by the library, on a phone, on a desktop and in columns between.
// A label that fits at 100% and is cut at a doubled text size only shows in a column of the right width, so
// every component also runs through a sweep of widths.
afterEach(async () => {
	document.documentElement.removeAttribute("style");
	await page.viewport(414, 896);
});

const ONLY = { only: ["text-zoom", "text-spacing"] };
/**
 * Column widths from a 360 px phone to a wide card. A KPI number never breaks (#1157): in the strip, two cells
 * to a row, it needs more than a 320 px screen has at a doubled text size, so the sweep starts at 360.
 */
const WIDTHS = Array.from({ length: 22 }, (_, i) => 360 + i * 16);
const WHICH = [
	"kpi-grid",
	"kpi-card",
	"stat",
	"ranked-bar",
	"property-list",
	"timeline",
	"card-header",
	"form-card",
	"badge-rows",
	"record-list",
	"feed-rows",
	"device-list",
	"editable-row",
] as const;
const VIEWPORTS = [
	[360, 740],
	[390, 844],
	[1280, 800],
] as const;

describe("text probes on the display components (#1657)", () => {
	for (const which of WHICH)
		it(`${which}: nothing of the library is cut`, async () => {
			const cut = new Set<string>();
			for (const [w, h] of VIEWPORTS) {
				await page.viewport(w, h);
				const screen = await render(PageDisplay, { which });
				await settled();
				for (const f of await detectPage(window, ONLY))
					if (f.owner === "library") cut.add(`${w}px ${f.rule} ${f.message}`);
				screen.unmount();
			}
			expect([...cut].sort()).toEqual([]);
		});

	for (const which of WHICH)
		it(`${which}: nothing of the library is cut in a column of any width`, async () => {
			await page.viewport(1280, 800);
			const cut = new Set<string>();
			for (const width of WIDTHS) {
				const screen = await render(PageDisplay, { which, width });
				await settled();
				for (const f of await detectPage(window, ONLY))
					if (f.owner === "library") cut.add(`${width}px ${f.rule} ${f.message}`);
				screen.unmount();
			}
			expect([...cut].sort()).toEqual([]);
		});
});
