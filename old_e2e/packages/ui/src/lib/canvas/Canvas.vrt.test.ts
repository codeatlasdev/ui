import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { applyTheme, matrixVrt, SCHEMES, vrtReady } from "../../../tests/vrt";
import Matrix from "./CanvasMatrix.test.svelte";

// #801: themes and forced colors. The matrix is every state of a node, an edge and a panel; the baselines are
// native per platform like the rest. Forced colors is its own screenshot: the same frame in system colors.
matrixVrt("Canvas", Matrix);

describe("Canvas (vrt) presets and forced colors", () => {
	for (const scheme of SCHEMES) {
		it(`ocean preset / ${scheme}`, async () => {
			applyTheme({ scheme, style: "solid" });
			document.documentElement.dataset.preset = "ocean";
			try {
				await render(Matrix);
				await vrtReady();
				await expect
					.element(page.getByTestId("matrix"))
					.toMatchScreenshot(`Canvas-ocean-${scheme}`);
			} finally {
				delete document.documentElement.dataset.preset;
			}
		});
	}

	it("forced colors", async () => {
		applyTheme({ scheme: "light", style: "solid" });
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "forced-colors", value: "active" }],
		});
		try {
			await render(Matrix);
			await vrtReady();
			expect(matchMedia("(forced-colors: active)").matches).toBe(true);
			await expect.element(page.getByTestId("matrix")).toMatchScreenshot("Canvas-forced-colors");
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] });
		}
	});
});
