import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import PagePanes from "./PagePanes.test.svelte";
import { detectPage } from "./page.js";

// #1657: a card inside a scrolling pane of the library (AppSettings, MasterDetail, MobilePane, Drawer) is a
// flex item of the pane. Its own `overflow: hidden` lets a flex item shrink below its content, so under a larger
// text size the pane squeezed the card instead of scrolling and cut its form.
afterEach(async () => {
	document.documentElement.removeAttribute("style");
	await page.viewport(414, 896);
});

const ONLY = { only: ["text-zoom", "text-spacing"] };
const WHICH = ["app-settings", "master-detail", "mobile-pane", "drawer"] as const;
const VIEWPORTS = [
	[390, 800],
	[1280, 800],
] as const;

describe("text probes on the cards of a scrolling pane (#1657)", () => {
	for (const which of WHICH)
		it(`${which}: no card is squeezed below its content`, async () => {
			const cut = new Set<string>();
			for (const [w, h] of VIEWPORTS) {
				await page.viewport(w, h);
				const screen = await render(PagePanes, { which });
				await settled();
				const cards = [...document.querySelectorAll<HTMLElement>(".ca-card")];
				expect(cards.length, `${w}px cards`).toBe(3);
				for (const c of cards) expect(c.getBoundingClientRect().height).toBeGreaterThan(0);
				for (const f of await detectPage(window, ONLY))
					if (f.owner === "library") cut.add(`${w}px ${f.rule} ${f.message}`);
				screen.unmount();
			}
			expect([...cut].sort()).toEqual([]);
		});
});
