import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import { applyTheme, SCHEMES, STYLES, vrtReady } from "../../../../tests/vrt";
import Matrix from "./KanbanQuietMatrix.test.svelte";

// #1042: the quiet board at exactly 1440px (a desktop board) and at 390px (the phone tab layout), light and dark.
// The browser viewport is set to the frame width, so the board lays out as it does on a real screen of that size.
const frames = [
	{ name: "KanbanQuiet", width: 1440, height: 900 },
	{ name: "KanbanQuietPhone", width: 390, height: 844 },
	{ name: "KanbanQuietCompact", width: 1440, height: 900, density: "compact" as const },
];

for (const { name, width, height, density } of frames) {
	describe(`${name} (vrt)`, () => {
		afterEach(async () => {
			await page.viewport(...VIEWPORTS.desktop);
		});
		for (const scheme of SCHEMES) {
			for (const style of STYLES) {
				it(`${scheme} / ${style}`, async () => {
					await page.viewport(width, height);
					applyTheme({ scheme, style });
					await render(Matrix, { width: `${width}px`, density });
					await settled();
					await vrtReady();
					expect(page.getByTestId("matrix").element().getBoundingClientRect().width).toBe(width);
					await expect
						.element(page.getByTestId("matrix"))
						.toMatchScreenshot(`${name}-${scheme}-${style}`);
				});
			}
		}
	});
}
