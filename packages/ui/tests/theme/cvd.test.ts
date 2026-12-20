import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { simulateCvd } from "../../src/lib/testing/cvd.js";
import { hexToOklch, oklchToHex } from "../../src/lib/utils/palette-generator.js";

// #829 (ADR 0003 §3 "Meaning"): success and error are the pair a red-green deficiency confuses. Under the
// Machado 2009 protanopia and deuteranopia simulations (severity 1) they keep a lightness gap of at least
// 0.1 (OKLab L) where AA leaves room for it: the dark scheme. In light, AA on a near-white surface caps
// both text tones under L ~0.53, so the gap would need an error red near L 0.33 (almost brown); there the
// meaning rides on the icon and the words (see the component test), as WCAG 1.4.1 asks everywhere.
const tokens = readFileSync(new URL("../../src/lib/styles/tokens.css", import.meta.url), "utf8");
const tone = (scheme: "light" | "dark", name: string) => {
	const blocks = tokens.split("/* ── Dark mode static overrides");
	const block = scheme === "light" ? blocks[0] : blocks[1];
	const m = new RegExp(`--ca-semantic-${name}:\\s*(oklch\\([^)]*\\))`).exec(block ?? "");
	if (!m) throw new Error(`no --ca-semantic-${name} in ${scheme}`);
	return oklchToHex(m[1]);
};
const L = (hex: string) => hexToOklch(hex).l;

describe("colour vision (#829)", () => {
	it("simulateCvd reproduces Machado 2009: pure red and green collapse under deuteranopia", () => {
		const r = L(simulateCvd("#ff0000", "deutan"));
		const g = L(simulateCvd("#00ff00", "deutan"));
		expect(simulateCvd("#808080", "protan")).toBe("#808080");
		expect(
			Math.abs(
				hexToOklch(simulateCvd("#ff0000", "deutan")).h -
					hexToOklch(simulateCvd("#00ff00", "deutan")).h
			)
		).toBeLessThan(15);
		expect(r).toBeLessThan(g);
	});

	for (const type of ["protan", "deutan"] as const)
		it(`dark: success and error stay ${type} apart by 0.1 in lightness`, () => {
			const s = L(simulateCvd(tone("dark", "success"), type));
			const e = L(simulateCvd(tone("dark", "error"), type));
			expect(Math.abs(s - e)).toBeGreaterThanOrEqual(0.1);
		});
});
