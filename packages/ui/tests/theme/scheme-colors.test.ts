import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { presetCSS, ROLE_TOKENS } from "../../src/lib/theme/define.js";

const tokensCSS = readFileSync(new URL("../../src/lib/styles/tokens.css", import.meta.url), "utf8");
const block = (css: string, selector: string) => {
	const start = css.indexOf(selector);
	return css.slice(start, css.indexOf("\n}", start));
};
const value = (css: string, token: string) => css.match(new RegExp(`${token}:\\s*([^;]+);`))?.[1];

const DEFAULTS = {
	light: block(tokensCSS, ':root,\n[data-theme-scope="light"] {'),
	dark: block(tokensCSS, '.dark,\n[data-theme-scope="dark"] {'),
};
/** The two blocks of a brand preset that sets every colour role for `scheme` alone. */
const setFor = (scheme: "light" | "dark") => {
	const roles = Object.fromEntries(Object.keys(ROLE_TOKENS).map((r) => [r, "#446688"]));
	const css = presetCSS({ id: "acme", color: "#2563eb", colors: { [scheme]: roles } }, "brand");
	return {
		light: block(css, '[data-preset="acme"]'),
		dark: block(css, '.dark[data-preset="acme"]'),
	};
};

describe("a colour set for one scheme stays in it (#2531)", () => {
	for (const [own, other] of [
		["light", "dark"],
		["dark", "light"],
	] as const)
		it(`${own} colours do not reach ${other}`, () => {
			const css = setFor(own);
			const names = [...css[own].matchAll(/(--ca-[\w-]+):/g)].map((m) => m[1]);
			expect(names.length).toBeGreaterThan(Object.keys(ROLE_TOKENS).length);
			// Undeclared in the other block, the cascade or an island would carry this scheme's value over.
			expect(names.filter((n) => value(css[other], n) === undefined)).toEqual([]);
			expect(css[other]).not.toContain("#446688");
		});

	it("the other scheme goes back to the stylesheet where it has a value", () => {
		const { dark } = setFor("light");
		const names = [...dark.matchAll(/(--ca-[\w-]+): (?:revert-layer|initial);/g)].map((m) => m[1]);
		expect(names).toContain("--ca-surface-floating");
		for (const n of names) {
			const declared = value(DEFAULTS.dark, n) !== undefined;
			expect([n, value(dark, n)]).toEqual([n, declared ? "revert-layer" : "initial"]);
		}
	});
});
