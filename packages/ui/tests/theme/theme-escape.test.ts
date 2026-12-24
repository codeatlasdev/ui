import { describe, expect, it } from "bun:test";
import { brandPresetCSS, themeHead } from "../../src/lib/integrations/head/theme-script.ts";

// A theme built from a customer's data (white label) goes into an inline <style> and <script>.
const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0;

describe("theme values cannot leave their place", () => {
	it("refuses a preset id that closes the tag or the selector", () => {
		for (const id of ["x</style><script>alert(1)</script>", 'a"]{}', "a\nb"]) {
			expect(() => themeHead({ presets: [{ id, color: "#112233" }] })).toThrow("preset id");
			expect(() => brandPresetCSS({ id, color: "#112233" })).toThrow("preset id");
		}
		expect(() =>
			themeHead({ presets: [{ id: "acme.com tenant-1", color: "#112233" }] })
		).not.toThrow();
	});

	it("escapes a closing tag in a string value, in the style and the script", () => {
		const evil = '"</style></script><script>alert(1)</script>"';
		const head = themeHead({ fonts: { body: evil }, defaultScheme: evil as "dark" });
		expect(count(head, /<\/style>/gi)).toBe(1);
		// Inside <style> only `</style` ends the element.
		expect(count(head.replace(/<style[\s\S]*?<\/style>/, ""), /<\/script>/gi)).toBe(1);
	});

	it.each([
		["a closing brace", { overrides: { light: { "--ca-brand-main": "red}body{display:none" } } }],
		["a second declaration", { overrides: { dark: { "--ca-brand-main": "red;color:red" } } }],
		["a key", { overrides: { light: { "a:b}c": "red" } } }],
		["a font", { fonts: { body: "Inter;}body{display:none" } }],
		["a newline in a string", { fonts: { body: '"a\n}body{x:y' } }],
		["an open comment", { fonts: { mono: "a /*" } }],
		[
			"an escaped end of an address",
			{ overrides: { light: { "--ca-x": 'url(\\)");}body{display:none}x{y:"' } } },
		],
		[
			"a name that ends in url",
			{ overrides: { light: { "--ca-x": 'aurl(x")");}body{display:none}x{y:"' } } },
		],
		[
			"a hash that ends in url",
			{ overrides: { light: { "--ca-x": '#url(x")");}body{display:none}x{y:"' } } },
		],
		[
			"an address after an old comment mark",
			{ overrides: { light: { "--ca-x": '<!--url(x");}body{display:none}z{y:")' } } },
		],
		[
			"an address after a no-break space",
			{ overrides: { light: { "--ca-x": 'url(\u00a0");}body{display:none}z{y:")' } } },
		],
		["typography", { typography: { measure: "1ch}*{x:y" } }],
	])("refuses %s", (_, options) => {
		expect(() => themeHead(options as never)).toThrow("[codeatlasdev/ui]");
	});

	it("keeps honest values", () => {
		const head = themeHead({
			fonts: { body: '"A; {b}", sans-serif' },
			overrides: {
				light: {
					"--ca-brand-main": "red;",
					"--ca-page-mesh": "url(data:image/png;base64,AA==)",
					"--ca-a": "red /* brand; {old} */",
					"--ca-b": "url( \"data:image/svg+xml,<svg a='(1)'/>\" ) center / cover",
				},
			},
		});
		expect(head).toContain('"A; {b}", sans-serif');
		expect(head).toContain("url(data:image/png;base64,AA==)");
		expect(head).toContain("red /* brand; {old} */");
	});
});
