import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { applyTheme, SCHEMES, vrtReady } from "../../../tests/vrt";
import Matrix from "./GlassRecipeMatrix.test.svelte";

// #1226: the glass Card painted from `defineTheme({ glass })`, light and dark.
describe("glass recipe (vrt)", () => {
	for (const scheme of SCHEMES)
		it(`card / ${scheme}`, async () => {
			applyTheme({ scheme, style: "glass" });
			await render(Matrix, {
				glass: { blur: "24px", saturate: "180%", fill: 0.55, overlayFill: 0.94, edge: "specular" },
			});
			await vrtReady();
			await expect
				.element(page.getByTestId("matrix"))
				.toMatchScreenshot(`glass-recipe-card-${scheme}`);
		});
});
