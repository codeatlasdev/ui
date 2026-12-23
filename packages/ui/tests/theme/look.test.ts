import { describe, expect, it } from "bun:test";
import { THEME_TS } from "../../src/cli/init-shared.ts";
import { defineTheme, themeCSS } from "../../src/lib/theme/define.ts";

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

	it("is on in a new app", () => {
		expect(THEME_TS).toContain('look: "calm"');
	});
});
