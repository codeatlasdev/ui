import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { VIEWPORTS } from "../../../../tests/viewports";
import { detect } from "../../testing/detectors.js";
import OpticalCenter from "./OpticalCenter.test.svelte";

// Golden rule: a control's label is centered on its capitals in any font the theme picks. The harness sets a
// face whose baseline sits low in its line box (Inter with its ascent raised and its descent cut), the case
// where a centered line box puts the caps visibly low.
describe("optical center of control labels", () => {
	it("buttons, tabs and segments keep their caps centered in a skewed face", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(OpticalCenter, {});
		await document.fonts.load('500 14px "Skewed"');
		await expect.element(screen.getByRole("button", { name: "Save changes" })).toBeVisible();
		await expect.poll(() => document.fonts.check('500 14px "Skewed"')).toBe(true);
		const found = await detect(window, { only: ["optical-center"] });
		expect(found.map((f) => f.message)).toEqual([]);
	});
});
