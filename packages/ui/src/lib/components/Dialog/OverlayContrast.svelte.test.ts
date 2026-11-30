import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { OVERLAY_PANELS, openPanel, rgba } from "../../../../tests/overlay-panels";
import { VIEWPORTS } from "../../../../tests/viewports";
import { withTheme } from "../../testing";

// #1299 (follow-up of #1158): alpha is a proxy; what a person reads is the text against the panel
// as composited over the page. A busy backdrop holds both extremes, so body text keeps 4.5:1 on the
// panel composited over black and over white (a blur only averages between them).
const over = ([r, g, b, a]: number[], [R, G, B]: number[]) => [
	r * a + R * (1 - a),
	g * a + G * (1 - a),
	b * a + B * (1 - a),
];
const lum = (c: number[]) => {
	const [r, g, b] = c.map((v) => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => {
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
};

/** Every visible element in the panel that holds its own text (not a part painting its own fill). */
function texts(panel: HTMLElement): HTMLElement[] {
	return [panel, ...panel.querySelectorAll<HTMLElement>("*")].filter((e) => {
		if (!e.checkVisibility() || !e.closest("*")) return false;
		if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) return false;
		// Only text sitting on the panel itself: an ancestor up to the panel with its own fill is a
		// chip, a button or a highlight, which has its own contrast pair.
		for (let el: HTMLElement | null = e; el && el !== panel; el = el.parentElement)
			if (rgba(getComputedStyle(el).backgroundColor)[3] > 0) return false;
		return true;
	});
}

const root = document.documentElement;
let restore = () => {};
afterEach(async () => {
	restore();
	await page.viewport(...VIEWPORTS.desktop);
});

describe("overlay text contrast over a busy page (#1299)", () => {
	for (const p of OVERLAY_PANELS)
		for (const scheme of ["light", "dark"] as const)
			for (const style of ["solid", "glass", "frosted"] as const)
				it(`${p.file} ${scheme} ${style}`, async () => {
					restore = withTheme({ scheme, style });
					if (style === "solid") root.removeAttribute("data-style");
					const panel = await openPanel(p);
					const fill = rgba(getComputedStyle(panel).backgroundColor);
					const found = texts(panel);
					expect(found.length, `${p.file}: no text on the panel`).toBeGreaterThan(0);
					for (const text of found) {
						const ink = rgba(getComputedStyle(text).color);
						// A disabled control's label is held to the `--ca-text-disabled` contract (3:1); WCAG
						// 1.4.3 exempts it, and a dimmer label is how the item reads as unavailable.
						const min = text.closest(":disabled, [aria-disabled='true'], [data-disabled]")
							? 3
							: 4.5;
						for (const backdrop of [
							[0, 0, 0],
							[255, 255, 255],
						]) {
							const surface = over(fill, backdrop);
							const label = `${p.file} over ${backdrop[0] ? "white" : "black"}: "${text.textContent?.trim().slice(0, 24)}"`;
							expect(ratio(over(ink, surface), surface), label).toBeGreaterThanOrEqual(min);
						}
					}
				});
});
