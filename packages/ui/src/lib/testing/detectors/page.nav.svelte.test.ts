import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import PageNav from "./PageNav.test.svelte";
import { detectPage } from "./page.js";

// #1643: the navigation components, with long realistic labels, must come out of the text-zoom and
// text-spacing detectors with nothing owned by the library, on a phone and on a desktop.
afterEach(async () => {
	document.documentElement.removeAttribute("style");
	await page.viewport(414, 896);
});

const ONLY = { only: ["text-zoom", "text-spacing"] };
const WHICH = [
	"app-settings",
	"shell",
	"shell-rail-labels",
	"tabs",
	"navigation-menu",
	"breadcrumb",
	"pagination",
	"stepper",
	"segmented",
	"toggle-group",
] as const;
const VIEWPORTS = [
	[360, 740],
	[390, 844],
	[1280, 800],
] as const;

describe("text probes on the navigation components (#1643)", () => {
	for (const which of WHICH)
		it(`${which}: nothing of the library is cut`, async () => {
			const cut = new Set<string>();
			for (const [w, h] of VIEWPORTS) {
				await page.viewport(w, h);
				const screen = await render(PageNav, { which });
				await settled();
				for (const f of await detectPage(window, ONLY))
					if (f.owner === "library") cut.add(`${w}px ${f.rule} ${f.message}`);
				screen.unmount();
			}
			expect([...cut].sort()).toEqual([]);
		});

	// The vertical list wraps and the item grows; the strip below 900px keeps one line and scrolls (#1643).
	it("app-settings: the desktop list wraps a long label, the strip below 900px scrolls", async () => {
		await page.viewport(1280, 800);
		const wide = await render(PageNav, { which: "app-settings" });
		await settled();
		const items = [...document.querySelectorAll<HTMLElement>(".ca-app-settings__nav-item")];
		const labels = items.map(
			(i) => i.querySelector<HTMLElement>(".ca-app-settings__nav-label") as HTMLElement
		);
		for (const l of labels)
			expect(l.scrollWidth, l.textContent ?? "").toBeLessThanOrEqual(l.clientWidth);
		const heights = items.map((i) => i.getBoundingClientRect().height);
		expect(Math.max(...heights), "a long label makes its item taller").toBeGreaterThan(
			Math.min(...heights) + 8
		);
		wide.unmount();

		await page.viewport(600, 800);
		const narrow = await render(PageNav, { which: "app-settings" });
		await settled();
		const strip = document.querySelector<HTMLElement>(".ca-app-settings__nav") as HTMLElement;
		expect(strip.scrollWidth, "the strip scrolls sideways").toBeGreaterThan(strip.clientWidth);
		const rows = new Set(
			[...document.querySelectorAll<HTMLElement>(".ca-app-settings__nav-item")].map((i) =>
				Math.round(i.getBoundingClientRect().height)
			)
		);
		expect(rows.size, "every item is one line tall").toBe(1);
		narrow.unmount();
	});

	// Truncation by design, not a clip: the rail is 52px wide and its caption is decorative (aria-hidden); the
	// button keeps the full name as aria-label and title (#1643).
	it("shell-rail-labels: a cut caption keeps its full label reachable", async () => {
		await page.viewport(1280, 800);
		const screen = await render(PageNav, { which: "shell-rail-labels" });
		await settled();
		const cut = [...document.querySelectorAll<HTMLElement>(".ca-rail__label")].filter(
			(l) => l.scrollWidth > l.clientWidth
		);
		expect(cut.length).toBeGreaterThan(0);
		for (const l of cut) {
			const button = l.closest("button") as HTMLElement;
			expect(button.getAttribute("title"), l.textContent ?? "").toBe(l.textContent);
			expect(button.getAttribute("aria-label")).toContain(l.textContent);
		}
		screen.unmount();
	});

	// The panel's rows were already cut with an ellipsis at the normal text size, which the detectors skip (they
	// report what a probe cuts that was not cut before): the label wraps and the row grows (#1643).
	it("shell: a panel row wraps a long label at the normal text size", async () => {
		await page.viewport(1280, 800);
		const screen = await render(PageNav, { which: "shell" });
		await settled();
		const rows = [...document.querySelectorAll<HTMLElement>(".ca-nav-item")];
		expect(rows.length).toBeGreaterThan(0);
		for (const row of rows) {
			const l = row.querySelector<HTMLElement>(".ca-nav-item__label") as HTMLElement;
			expect(l.scrollWidth, l.textContent ?? "").toBeLessThanOrEqual(l.clientWidth);
			expect(row.scrollHeight, `${l.textContent} row`).toBeLessThanOrEqual(row.clientHeight);
		}
		expect(Math.max(...rows.map((r) => r.getBoundingClientRect().height))).toBeGreaterThan(40);
		screen.unmount();
	});
});
