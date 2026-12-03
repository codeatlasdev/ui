import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { rgba } from "../../../../tests/contrast-probe";
import { OVERLAY_PANELS, openPanel } from "../../../../tests/overlay-panels";
import { VIEWPORTS } from "../../../../tests/viewports";
import { expectOpaqueSurface, withTheme } from "../../testing";

// The opaque-overlay contract (#1158): a panel that carries text keeps a fill of alpha >= 0.9 in
// both schemes, on the default style and on the blurred ones, where the overlay tint is see-through.
const STYLES = ["solid", "glass", "frosted"] as const;
const SCHEMES = ["light", "dark"] as const;

const root = document.documentElement;
let restore = () => {};
afterEach(async () => {
	restore();
	root.style.removeProperty("--ca-sheet-bg");
	root.style.removeProperty("--ca-surface-floating");
	root.style.removeProperty("--ca-surface-overlay");
	await page.viewport(...VIEWPORTS.desktop);
});

describe("opaque overlay (#1158)", () => {
	for (const p of OVERLAY_PANELS)
		for (const scheme of SCHEMES)
			for (const style of STYLES)
				it(`${p.file} ${scheme} ${style}`, async () => {
					restore = withTheme({ scheme, style });
					// `solid` is the default: the page carries no data-style at all.
					if (style === "solid") root.removeAttribute("data-style");
					await expectOpaqueSurface(await openPanel(p));
				});

	// The `sheet` role (#1299): a `--ca-sheet-bg` on :root reaches every modal panel, Sheet included.
	const SHEETS = ["Dialog", "AlertDialog", "Drawer", "Sheet", "DocsSearch"];
	for (const p of OVERLAY_PANELS.filter((x) => SHEETS.some((s) => x.file.endsWith(`/${s}.svelte`))))
		it(`a sheet token at alpha 0.8 fails ${p.file}`, async () => {
			root.style.setProperty(
				"--ca-sheet-bg",
				"color-mix(in oklab, var(--ca-surface-overlay) 80%, transparent)"
			);
			await expect(expectOpaqueSurface(await openPanel(p))).rejects.toThrow(
				/alpha 0\.8\b.*below 0\.9/
			);
		});
});

// #1299: every panel paints its fill from the overlay tokens, so a theme that re-points the overlay
// surfaces (`--ca-surface-overlay` and `--ca-surface-floating`, the roots of `--ca-overlay-bg`,
// `--ca-sheet-bg`, `--ca-panel-bg` and the listbox fills) recolors all of them. A panel on
// `--ca-surface-raised`, a literal or the UA `Canvas` stays behind.
describe("overlay fill comes from the overlay tokens (#1299)", () => {
	for (const p of OVERLAY_PANELS)
		it(`${p.file}`, async () => {
			root.removeAttribute("data-style");
			for (const t of ["--ca-surface-overlay", "--ca-surface-floating"])
				root.style.setProperty(t, "rgb(12, 160, 40)");
			const fill = getComputedStyle(await openPanel(p)).backgroundColor;
			const [r, g, b] = rgba(fill);
			for (const [got, want] of [
				[r, 12],
				[g, 160],
				[b, 40],
			])
				expect(Math.abs(got - want), `${p.file}: ${fill}`).toBeLessThanOrEqual(3);
		});
});
