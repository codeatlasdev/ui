import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";
import { defineTheme, type ThemeDefinition, themeCSS } from "../../src/lib/theme/define.js";

const base = readFileSync(new URL("../../src/lib/styles/base.css", import.meta.url), "utf8");

function spacing(def: Partial<ThemeDefinition>) {
	const { document, getComputedStyle } = new Window();
	const body = base.match(/^body \{[^}]*\}/m)?.[0] ?? "";
	const heading = base.match(/^:where\(h1,[^{]*\{[^}]*\}/m)?.[0] ?? "";
	document.head.innerHTML = `<style>:root{--ca-heading-tracking:-1px}${body}${heading}${themeCSS(defineTheme(def))}</style>`;
	document.body.innerHTML = "<h2>Title</h2>";
	return [document.body, document.querySelector("h2")!].map(
		(el) => getComputedStyle(el).letterSpacing
	);
}

describe("body letter-spacing (#2404)", () => {
	it("follows typography of the body role; headings keep their own", () => {
		expect(spacing({ type: { body: { tracking: "-0.5px" } } })).toEqual(["-0.5px", "-1px"]);
	});

	it("adds no spacing without it", () => {
		// happy-dom computes a `normal` reached through a var() fallback as empty.
		expect(["", "normal"]).toContain(spacing({})[0]);
	});
});
