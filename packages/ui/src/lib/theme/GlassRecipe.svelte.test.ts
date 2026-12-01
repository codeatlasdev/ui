import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, onTestFinished } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Surface from "../components/Surface/Surface.svelte";
import { expectOpaqueSurface, withTheme } from "../testing";
import { defineTheme, type GlassOptions, themeCSS } from "./define.js";

// #1226: the glass values of an app come from `defineTheme({ glass })`, apply under `data-style="glass"`
// only, and the edge is an inset shadow (no border).
const AC: GlassOptions = {
	blur: "24px",
	saturate: "180%",
	fill: 0.55,
	overlayFill: 0.94,
	edge: "specular",
};
const body = createRawSnippet(() => ({ render: () => `<p>Content</p>` }));

let restore = () => {};
let sheet: HTMLStyleElement | undefined;
function theme(glass: GlassOptions, scheme: "light" | "dark", style: "glass" | "solid") {
	sheet = document.createElement("style");
	sheet.textContent = themeCSS(defineTheme({ glass }));
	document.head.append(sheet);
	restore = withTheme({ scheme, style });
}
afterEach(() => {
	restore();
	sheet?.remove();
});

const regular = async () => {
	const screen = await render(Surface, { elevation: 3, children: body });
	return { screen, el: screen.container.firstElementChild as HTMLElement };
};

describe("glass option on a Surface regular", () => {
	for (const scheme of ["light", "dark"] as const) {
		it(`${scheme}: blur(24px) saturate(180%) and an inset top edge, no border`, async () => {
			theme(AC, scheme, "glass");
			const { screen, el } = await regular();
			const cs = getComputedStyle(el);
			// Chromium serialises a percentage argument as a number: 180% reads back as 1.8.
			expect(cs.backdropFilter).toMatch(/^blur\(24px\) saturate\((180%|1\.8)\)$/);
			expect(cs.borderTopWidth).toBe("0px");
			expect(cs.boxShadow).toMatch(/0px 1px 0px 0px inset/);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("the fill follows glass.fill", async () => {
		theme({ fill: 0.4 }, "light", "glass");
		const { el } = await regular();
		expect(getComputedStyle(el).backgroundColor).toMatch(/\/ 0\.4\)$/);
	});

	it("an overlay keeps its fill at overlayFill", async () => {
		theme(AC, "dark", "glass");
		const el = document.createElement("div");
		el.className = "glass-overlay";
		document.body.append(el);
		onTestFinished(() => el.remove());
		const alpha = await expectOpaqueSurface(el, { min: 0.94 });
		expect(alpha).toBeCloseTo(0.94, 2);
	});

	it("solid (the default) stays opaque and unblurred with the option set", async () => {
		theme(AC, "light", "solid");
		const { el } = await regular();
		expect(getComputedStyle(el).backdropFilter).toBe("none");
	});
});
