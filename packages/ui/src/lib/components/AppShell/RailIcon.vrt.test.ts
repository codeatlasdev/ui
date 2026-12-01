import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { applyTheme, matrixVrt, SCHEMES, vrtReady } from "../../../../tests/vrt";
import Matrix from "./RailIconMatrix.test.svelte";

matrixVrt("RailIcon", Matrix);

// Hover needs a real pointer: the tile and its pill, one capture per scheme.
describe("RailIcon hover (vrt)", () => {
	for (const scheme of SCHEMES) {
		it(scheme, async () => {
			applyTheme({ scheme, style: "solid" });
			await render(Matrix, {});
			await vrtReady();
			await userEvent.hover(page.getByLabelText("default", { exact: true }));
			await vrtReady({ parkPointer: false });
			await expect.element(page.getByTestId("matrix")).toMatchScreenshot(`RailIconHover-${scheme}`);
		});
	}
});
