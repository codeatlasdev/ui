import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { rgba } from "../../../tests/overlay-panels";
import ChipRow from "../components/Chip/ChipRow.test.svelte";
import Tabs from "../components/Tabs/TabsViews.test.svelte";
import Segmented from "../components/ToggleGroup/SegmentedControlHarness.test.svelte";
import { withTheme } from "../testing";

// #1229: an outer ring is seen against the surface around the item; a ring drawn inside the item
// (#1416, #1417) is seen against the item's own fill. On a selected item that fill is brand-tinted,
// and the ring is a brand hue too, so it must keep 3:1 against it (WCAG 1.4.11) in every preset.
const PRESETS = ["amber", "ocean", "crimson", "cyan", "violet", "emerald", "rose", "slate"];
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
/** The colour behind `el`: its own fill composited over every ancestor's, down to the page. */
function behind(el: HTMLElement): number[] {
	const chain: HTMLElement[] = [];
	for (let e: HTMLElement | null = el; e; e = e.parentElement) chain.push(e);
	let c = rgba(getComputedStyle(document.body).backgroundColor);
	let base = c[3] > 0 ? c.slice(0, 3) : [255, 255, 255];
	for (const e of chain.reverse()) {
		c = rgba(getComputedStyle(e).backgroundColor);
		if (c[3] > 0) base = over(c, base);
	}
	return base;
}
/**
 * What touches the inner side of an inset ring: an inset shadow at least as deep as the ring
 * (the two-tone ring of WCAG technique C40) when the item draws one, else the item's own fill.
 */
function inside(el: HTMLElement): number[] {
	const cs = getComputedStyle(el);
	const ring = Number.parseFloat(cs.outlineWidth);
	const m =
		/^(rgba?\([^)]*\)|oklab\([^)]*\)|oklch\([^)]*\)|color\([^)]*\)) 0px 0px 0px ([\d.]+)px inset/.exec(
			cs.boxShadow
		);
	if (m && Number.parseFloat(m[2]) >= ring * 2)
		return over(rgba(m[1]), behind(el.parentElement as HTMLElement));
	return behind(el);
}

async function focusSelected(container: HTMLElement, sel: string) {
	const before = document.createElement("button");
	before.textContent = "before";
	container.prepend(before);
	before.focus();
	await userEvent.tab();
	const el = document.activeElement as HTMLElement;
	expect(el.matches(sel), `${el.className}`).toBe(true);
	return el;
}

let restore = () => {};
afterEach(() => restore());

const CASES = [
	{
		name: "line tab (active)",
		mount: () => render(Tabs, { variant: "line" }),
		sel: ".ca-tabs-trigger[data-state='active']:focus-visible",
	},
	{
		name: "segment (on)",
		mount: () => render(Segmented, { "aria-label": "Range", initial: "day" }),
		sel: ".ca-seg__item[data-state='on']:focus-visible",
	},
	{
		name: "chip in a ChipRow",
		mount: () => render(ChipRow),
		sel: ".ca-chip:focus-visible",
	},
];

describe("inset focus ring against the item's own fill (#1229)", () => {
	for (const c of CASES)
		for (const scheme of ["light", "dark"] as const)
			it(`${c.name}, ${scheme}, every preset`, async () => {
				await page.viewport(1280, 720);
				const screen = await c.mount();
				const el = await focusSelected(screen.container, c.sel);
				for (const preset of PRESETS) {
					restore();
					restore = withTheme({ scheme, preset });
					await new Promise((r) => requestAnimationFrame(r));
					const ring = rgba(getComputedStyle(el).outlineColor).slice(0, 3);
					expect(ratio(ring, inside(el)), `${preset}`).toBeGreaterThanOrEqual(3);
				}
			});
});
