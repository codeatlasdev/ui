import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { applyTheme, matrixVrt, vrtReady } from "../../../../tests/vrt";
import Matrix from "./WhiteboardMatrix.test.svelte";

// #801: the Canvas2D layer in both schemes (the layer reads plain colors from the theme) and in forced colors.
matrixVrt("Whiteboard", Matrix);

describe("Whiteboard (vrt) forced colors", () => {
	it("forced colors", async () => {
		applyTheme({ scheme: "light", style: "solid" });
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "forced-colors", value: "active" }],
		});
		try {
			await render(Matrix);
			await vrtReady();
			// The layer repaints on the next frame after the media query is read.
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
			expect(matchMedia("(forced-colors: active)").matches).toBe(true);
			await expect
				.element(page.getByTestId("matrix"))
				.toMatchScreenshot("Whiteboard-forced-colors");
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] });
		}
	});
});
