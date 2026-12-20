import { describe, expect, it } from "bun:test";
import {
	hexToRgb,
	oklchToRgb,
	rgbToHex,
	rgbToOklch,
	WCAG,
	wcagRatio,
} from "../../src/lib/utils/color-space.js";
import { readableOn } from "../../src/lib/utils/css-color.js";

// The one home of the sRGB / WCAG / OKLab maths; every other module imports it.
describe("css-color maths", () => {
	it("WCAG ratio of black on white is 21 and the floors are the published ones", () => {
		expect(wcagRatio([0, 0, 0], [1, 1, 1])).toBeCloseTo(21, 10);
		expect(wcagRatio([1, 1, 1], [1, 1, 1])).toBe(1);
		expect(WCAG).toEqual({ AAA: 7, AA: 4.5, AA_LARGE: 3 });
	});

	it("readableOn picks the higher-contrast side and falls back to black on an unreadable color", () => {
		expect(readableOn("#000000")).toBe("#ffffff");
		expect(readableOn("#ffffff")).toBe("#000000");
		expect(readableOn("#f59e0b")).toBe("#000000");
		expect(readableOn("#1e3a8a")).toBe("#ffffff");
		expect(readableOn("var(--x)")).toBe("#000000");
	});

	it("hex and OKLCH round-trip", () => {
		for (const hex of ["#f59e0b", "#1e3a8a", "#808080", "#000000", "#ffffff"]) {
			const { l, c, h } = rgbToOklch(hexToRgb(hex));
			expect(rgbToHex(oklchToRgb(l, c, h))).toBe(hex);
		}
		expect(rgbToOklch([0.5, 0.5, 0.5]).h).toBe(0);
	});
});
