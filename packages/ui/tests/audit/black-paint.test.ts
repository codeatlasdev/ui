import { describe, expect, it } from "bun:test";
import { showsFocus } from "../../src/lib/testing/focus-paint.ts";

// #2268: `rgb(0, 0, 0)` ends in "0)" like a zero alpha, and black counted as nothing painted.
describe("showsFocus reads the alpha, not the last channel", () => {
	const ring = (color: string) =>
		showsFocus({ outlineWidth: 0, outlineStyle: "none", boxShadow: `${color} 0px 0px 0px 2px` });

	it("sees a ring of pure black, in any notation", () => {
		for (const black of ["rgb(0, 0, 0)", "rgba(0, 0, 0, 0.5)", "oklch(0 0 0)", "color(srgb 0 0 0)"])
			expect([black, ring(black)]).toEqual([black, true]);
	});

	it("does not see a transparent one", () => {
		for (const none of [
			"transparent",
			"rgba(0, 0, 0, 0)",
			"rgba(255, 0, 0, 0.0)",
			"oklab(0 0 0 / 0)",
			"oklch(0 0 0 / 0%)",
		])
			expect([none, ring(none)]).toEqual([none, false]);
	});
});
