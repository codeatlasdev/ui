import { describe, expect, it } from "bun:test";
import { defineTheme, missingAliases, ROLE_TOKENS, themeCSS } from "../../src/lib/theme/define.js";

const SELECTORS = ":root,\n[data-preset],\n[data-theme-scope],\n[data-ca-tokens] {";

describe("defineTheme({ aliases }) (#677)", () => {
	it("emits one block on every scope the kit declares tokens on", () => {
		const css = themeCSS(
			defineTheme({
				aliases: {
					"--ca-brand-main": "var(--acme-primary)",
					"--ca-surface-base": "var(--acme-bg)",
				},
			})
		);
		expect(css).toBe(
			`${SELECTORS}\n  --ca-brand-main: var(--acme-primary);\n  --ca-surface-base: var(--acme-bg);\n}`
		);
	});

	it("comes before the overrides, so an explicit override still wins", () => {
		const css = themeCSS(
			defineTheme({
				aliases: { "--ca-brand-main": "var(--acme-primary)" },
				overrides: { light: { "--ca-brand-main": "red" } },
			})
		);
		expect(css.indexOf("var(--acme-primary)")).toBeLessThan(css.indexOf("red"));
	});

	it("throws at build on a key that is not a public token, naming it", () => {
		expect(() => defineTheme({ aliases: { "--ca-brand-mian": "var(--x)" } })).toThrow(
			'aliases: "--ca-brand-mian" is not a public --ca-* token'
		);
		expect(() => defineTheme({ aliases: { "--acme-primary": "var(--x)" } })).toThrow(
			'"--acme-primary"'
		);
		// a component-local token is not public either
		expect(() => defineTheme({ aliases: { "--ca-chip-bg": "var(--x)" } })).toThrow(
			'"--ca-chip-bg"'
		);
	});

	it("rejects a value that could close the declaration", () => {
		for (const v of ["red; } body { color: red", "", "a}b", "x</style>"])
			expect(() => defineTheme({ aliases: { "--ca-brand-main": v } })).toThrow(
				'aliases["--ca-brand-main"]'
			);
	});

	it("emits nothing without aliases: the default theme CSS is empty", () => {
		expect(themeCSS(defineTheme())).toBe("");
		expect(themeCSS(defineTheme({ aliases: {} }))).toBe("");
	});

	it("accepts the radius knob as an alias", () => {
		expect(() => defineTheme({ aliases: { "--ca-radius-base": "var(--radius)" } })).not.toThrow();
	});
});

describe("missingAliases (#677)", () => {
	it("names the color-role tokens a mapping leaves to the preset", () => {
		const missing = missingAliases({
			"--ca-brand-main": "var(--p)",
			"--ca-surface-base": "var(--b)",
		});
		expect(missing).toContain("--ca-text-primary");
		expect(missing).toContain("--ca-focus-ring");
		expect(missing).not.toContain("--ca-brand-main");
		expect(missing).not.toContain("--ca-surface-base");
	});

	it("is empty once every role is mapped", () => {
		const all = Object.fromEntries(
			["--ca-brand-main", ...Object.values(ROLE_TOKENS)].map((k) => [k, "var(--x)"])
		);
		expect(missingAliases(all)).toEqual([]);
	});

	it("is empty for a map that sets no colour role: radius and fonts are complete", () => {
		expect(missingAliases({ "--ca-radius-base": "var(--radius)" })).toEqual([]);
		expect(missingAliases({})).toEqual([]);
	});
});
