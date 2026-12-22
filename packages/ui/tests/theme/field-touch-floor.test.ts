import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { defineTheme, type ThemeDefinition, themeCSS } from "../../src/lib/theme/define.js";

const tokens = readFileSync(new URL("../../src/lib/styles/tokens.css", import.meta.url), "utf8");

/** The last value each custom property gets from `css` for a pointer (layered tokens first, the theme on top). */
function declared(css: string, pointer: "fine" | "coarse", out: Record<string, string> = {}) {
	const media: boolean[] = [];
	for (const [, open, close, name, value] of css
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.matchAll(/([^{};]*)\{|(\})|(--[\w-]+)\s*:\s*([^;}]+)/g)) {
		if (open !== undefined) {
			const q = open.match(/@media \(pointer: (\w+)\)/);
			const dark = open.includes(".dark") || open.includes('="dark"');
			media.push(!dark && (!open.includes("@media") || q?.[1] === pointer));
		} else if (close) media.pop();
		else if (media.every(Boolean)) out[name] = value.trim();
	}
	return out;
}

/** Computes a px length made of var() and max(), the only functions these tokens use. */
function px(value: string, vars: Record<string, string>): number {
	let v = value;
	for (let prev = ""; prev !== v;) {
		prev = v;
		v = v.replace(/var\((--[\w-]+)(?:,\s*([^()]+))?\)/g, (_, n, fallback) => vars[n] ?? fallback);
	}
	const max = v.match(/^max\((.+)\)$/);
	return max
		? Math.max(...max[1].split(",").map((p) => Number.parseFloat(p)))
		: Number.parseFloat(v);
}

const heights = (def: Partial<ThemeDefinition>) =>
	(["fine", "coarse"] as const).map((pointer) => {
		const vars = declared(themeCSS(defineTheme(def)), pointer, declared(tokens, pointer));
		return px(vars["--ca-control-height"], vars);
	});

describe("field height and the touch floor (#2399)", () => {
	const field = (height: string) => ({ components: { field: { height } } });

	it("sets the fine-pointer height and keeps 44px under a coarse one", () => {
		expect(heights(field("32px"))).toEqual([32, 44]);
		expect(heights(field("52px"))).toEqual([52, 52]);
	});

	it("wins over density auto on a fine pointer, floor included", () => {
		expect(heights({ density: "auto", ...field("40px") })).toEqual([40, 44]);
	});

	it("leaves the heights as they were without the option", () => {
		expect(heights({})).toEqual([36, 44]);
		expect(heights({ density: "auto" })).toEqual([32, 44]);
	});
});
