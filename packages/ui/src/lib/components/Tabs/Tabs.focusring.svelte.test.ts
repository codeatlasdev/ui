import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./TabsViews.test.svelte";

// #1229 case B: the strip scrolls sideways (`overflow-y: hidden` with it), so a ring drawn outside a
// tab is cut where the strip has no room for it: on `variant="line"` (no padding) the focused tab
// showed only the sides of its ring, like brackets. The whole ring must fit in the strip's box.
function ringInside(tab: HTMLElement, strip: HTMLElement) {
	const cs = getComputedStyle(tab);
	const out = Number.parseFloat(cs.outlineWidth) + Number.parseFloat(cs.outlineOffset);
	const t = tab.getBoundingClientRect();
	const s = strip.getBoundingClientRect();
	return t.top - out >= s.top - 0.5 && t.bottom + out <= s.bottom + 0.5;
}

describe("Tabs focus ring is never clipped (#1229)", () => {
	for (const variant of ["pill", "line"] as const)
		for (const viewport of [
			[390, 800],
			[1280, 720],
		] as const)
			it(`${variant} at ${viewport[0]}px`, async () => {
				await page.viewport(viewport[0], viewport[1]);
				const screen = await render(Harness, { variant });
				const before = document.createElement("button");
				before.textContent = "before";
				screen.container.prepend(before);
				before.focus();
				await userEvent.tab();
				const tab = screen.getByTestId("view-a").element() as HTMLElement;
				expect(document.activeElement).toBe(tab);
				expect(tab.matches(":focus-visible")).toBe(true);
				expect(getComputedStyle(tab).outlineStyle).toBe("solid");
				expect(ringInside(tab, screen.getByTestId("views").element() as HTMLElement)).toBe(true);
			});
});
