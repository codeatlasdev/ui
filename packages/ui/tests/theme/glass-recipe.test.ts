import { describe, expect, it } from "bun:test";
import { presetContrastIssues } from "../../src/lib/theme/contrast.js";
import { defineTheme, themeCSS } from "../../src/lib/theme/define.js";
import { mergeTheme } from "../../src/lib/theme/styles.js";

// #1226: `defineTheme({ glass })` writes the Liquid Glass values of an app from one object, scoped to
// `data-style="glass"` so the opaque default never blurs. Contrast of the overlay text is measured.
const AC = {
	blur: "24px",
	saturate: "180%",
	fill: 0.55,
	overlayFill: 0.94,
	edge: "specular",
} as const;
const GLASS = '[data-style="glass"]';

/** Declarations of the first rule whose selector list starts with `[data-style="glass"]`. */
function glassBlock(css: string): string {
	const i = css.indexOf(GLASS);
	return i < 0 ? "" : css.slice(i, css.indexOf("}", i));
}

describe("defineTheme glass → CSS", () => {
	it("emits nothing without the option", () => {
		expect(themeCSS(defineTheme())).not.toContain(GLASS);
	});

	it("writes the four tokens, scoped to data-style glass", () => {
		const block = glassBlock(themeCSS(defineTheme({ glass: AC })));
		expect(block).toContain("--ca-blur-regular: blur(24px) saturate(180%);");
		expect(block).toContain(
			"--ca-glass-tint: color-mix(in oklab, var(--ca-surface-raised) 55%, transparent);"
		);
		expect(block).toContain(
			"--ca-overlay-bg: color-mix(in oklab, var(--ca-surface-floating, var(--ca-surface-overlay)) 94%, transparent);"
		);
		expect(block).toContain("--ca-surface-glass-edge: inset 0 1px 0 var(--ca-glass-rim);");
	});

	it("draws the edge as an inset shadow, never as a border", () => {
		const css = themeCSS(defineTheme({ glass: AC }));
		expect(glassBlock(css)).not.toMatch(/border(?!-width)/);
		expect(glassBlock(css)).toContain("--ca-mat-edge: var(--ca-surface-glass-edge);");
	});

	it("emits only the tokens that were set", () => {
		const block = glassBlock(themeCSS(defineTheme({ glass: { fill: 0.4 } })));
		expect(block).toContain("--ca-glass-tint:");
		expect(block).not.toContain("--ca-blur-regular");
		expect(block).not.toContain("--ca-overlay-bg");
		expect(block).not.toContain("--ca-surface-glass-edge");
	});

	it("keeps the lib default of the half of the blur that was not set", () => {
		expect(glassBlock(themeCSS(defineTheme({ glass: { blur: "30px" } })))).toContain(
			"--ca-blur-regular: blur(30px) saturate(180%);"
		);
		expect(glassBlock(themeCSS(defineTheme({ glass: { saturate: "150%" } })))).toContain(
			"--ca-blur-regular: blur(22px) saturate(150%);"
		);
	});

	it("maps the other edges", () => {
		expect(glassBlock(themeCSS(defineTheme({ glass: { edge: "none" } })))).toContain(
			"--ca-surface-glass-edge: 0 0 #0000;"
		);
		expect(glassBlock(themeCSS(defineTheme({ glass: { edge: "outline" } })))).toContain(
			"--ca-surface-glass-edge: inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle);"
		);
	});

	it("rejects a value that could leave the declaration", () => {
		const bad = (glass: object) => () => defineTheme({ glass } as never);
		expect(bad({ blur: "24px; color: red" })).toThrow(/glass\.blur/);
		expect(bad({ saturate: "blur(2px)" })).toThrow(/glass\.saturate/);
		expect(bad({ fill: 1.2 })).toThrow(/glass\.fill/);
		expect(bad({ overlayFill: -0.1 })).toThrow(/glass\.overlayFill/);
		expect(bad({ edge: "red" })).toThrow(/glass\.edge/);
	});

	it("survives mergeTheme", () => {
		const merged = mergeTheme({ glass: { blur: "24px" } }, { glass: { fill: 0.5 } });
		expect(merged.glass).toEqual({ blur: "24px", fill: 0.5 });
		expect(defineTheme(merged).glass).toEqual({ blur: "24px", fill: 0.5 });
	});
});

describe("overlayFill contrast (#1226)", () => {
	const issues = (overlayFill: number) =>
		presetContrastIssues(defineTheme({ glass: { overlayFill } }));

	it("passes the AC value, 0.94", () => {
		expect(issues(0.94)).toEqual([]);
	});

	it("fails a see-through overlay with the measured ratio, per scheme", () => {
		const found = issues(0.8);
		expect(found.length).toBeGreaterThan(0);
		for (const i of found) {
			expect(i.ratio).toBeLessThan(4.5);
			expect(i.message).toMatch(/glass\.overlayFill 0\.8.*\d\.\d\d:1.*4\.5:1/);
		}
		expect(found.map((i) => i.scheme)).toContain("dark");
	});

	it("measures a brand preset too", () => {
		const t = defineTheme({
			presets: [{ id: "night", color: "#f27636" }],
			glass: { overlayFill: 0.7 },
		});
		expect(presetContrastIssues(t).some((i) => i.preset === "night")).toBe(true);
	});

	it("says nothing when overlayFill is unset", () => {
		expect(presetContrastIssues(defineTheme({ glass: { blur: "24px" } }))).toEqual([]);
	});
});
