import { describe, expect, it } from "bun:test";
import { THEME_TS } from "../../src/cli/init-shared.ts";
import { BUILTIN_PRESETS } from "../../src/lib/theme/builtins.ts";
import { defaultPresetTokens, defineTheme, themeCSS } from "../../src/lib/theme/define.ts";
import { contrast } from "../../src/lib/utils/color.ts";

describe("look: calm", () => {
	it("is one switch, off unless asked", () => {
		expect(themeCSS(defineTheme({ look: "calm" }))).toContain("--ca-calm: 100%");
		expect(themeCSS(defineTheme())).not.toContain("--ca-calm");
	});

	it("quiets the menu row under the keyboard, only when asked", () => {
		expect(themeCSS(defineTheme({ look: "calm" }))).toContain(
			"--ca-highlight-bg: var(--ca-action-selected)"
		);
		expect(themeCSS(defineTheme())).not.toContain("--ca-highlight");
	});
});

describe("look: soft (#2777)", () => {
	const soft = themeCSS(defineTheme({ look: "soft" }));

	it("costs nothing until asked: the other looks carry none of it", () => {
		for (const css of [themeCSS(defineTheme()), themeCSS(defineTheme({ look: "calm" }))])
			expect(css).not.toMatch(/ca\.look|--ca-soft/);
	});

	it("is calm too: no brand colour on position", () => {
		expect(soft).toContain("--ca-calm: 100%");
	});

	it("beats the components and loses to the CSS of an app", () => {
		// The layer comes last, and declaring the whole order here keeps it: this style is the first one of the page.
		expect(soft).toContain(
			"@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components, ca.look;"
		);
		// What an app may set on :root is written with no specificity, so its own value wins.
		for (const token of ["--ca-tabs-active-bg", "--ca-field-radius", "--ca-highlight-bg"]) {
			const block = soft.slice(0, soft.indexOf(token)).split("}").pop();
			expect(block, token).toContain(":where(");
		}
	});

	it("leaves forced colors to the components, which draw their own edges there", () => {
		expect(soft).toMatch(/@media not \(forced-colors: active\) \{\s*@layer ca\.look/);
	});

	it("stops at a part of the page that shows another theme", () => {
		expect(soft).toContain('@scope (:root) to ([data-ca-look="off"])');
	});

	it("sees the material on <html>, the root of its scope", () => {
		// Inside `@scope` a selector with no `:scope` starts below the root.
		for (const [selector] of soft.matchAll(/^[^\n{]*\[data-style=[^\n{]*/gm))
			expect(selector).toStartWith(":is(:scope, :scope *)");
	});

	it("keeps a choice the theme makes", () => {
		const own = themeCSS(
			defineTheme({
				look: "soft",
				controlRadius: "sm",
				components: { field: { variant: "underline" } },
			})
		);
		expect(own).not.toContain("--ca-radius-control: var(--ca-radius-pill)");
		expect(own).not.toContain("--ca-field-shadow");
	});

	it("marks what is selected with ink that reads in every preset", () => {
		for (const { id } of BUILTIN_PRESETS) {
			const tokens = defaultPresetTokens(defineTheme({ look: "soft", defaultPreset: id }));
			for (const scheme of ["light", "dark"] as const) {
				const { "--ca-text-primary": ink, "--ca-surface-base": paper } = tokens[scheme];
				// Text on the mark (4.5:1), so the mark on the page (3:1) as well.
				expect(contrast(paper, ink), `${id} ${scheme}`).toBeGreaterThanOrEqual(7);
			}
		}
	});

	it("is on in a new app", () => {
		expect(THEME_TS).toContain('look: "soft"');
	});
});
