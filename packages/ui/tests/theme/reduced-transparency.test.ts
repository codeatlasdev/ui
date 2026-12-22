import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const lib = join(import.meta.dir, "../../src/lib");

interface Decl {
	file: string;
	/** Selectors and at-rules around the declaration, outermost first. */
	at: string;
	prop: string;
	value: string;
}

/** Every declaration of every style sheet and `<style>` block of the library (charts draw on canvas). */
const decls: Decl[] = [...new Bun.Glob("**/*.{css,svelte}").scanSync(lib)].flatMap((file) => {
	let css = readFileSync(join(lib, file), "utf8");
	if (file.endsWith(".svelte"))
		css = [...css.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
	const stack: string[] = [];
	const out: Decl[] = [];
	for (const [, open, close, prop, value] of css
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.matchAll(/([^{};]*)\{|(\})|(?<![\w-])([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g))
		if (open !== undefined) stack.push(open.trim());
		else if (close) stack.pop();
		else out.push({ file, at: stack.join(" | "), prop, value: value.trim() });
	return out;
});

const asked = (d: Decl) => d.at.includes("prefers-reduced-transparency: reduce");
const fallback = (d: Decl) => /forced-colors|prefers-reduced|@supports not/.test(d.at);
/** Custom properties the preference sets above any theme: layered `!important` beats unlayered CSS. */
const forced = new Map(
	decls
		.filter((d) => asked(d) && d.value.endsWith("!important") && d.prop.startsWith("--"))
		.map((d) => [d.prop, d.value.replace(/\s*!important$/, "")])
);

/** Whether a `backdrop-filter` value ends at `none` with the preference on. */
function clears(value: string, seen = new Set<string>()): boolean {
	if (value === "none") return true;
	const name = value.match(/^var\((--[\w-]+)\)$/)?.[1];
	if (!name) return false;
	if (forced.has(name)) return forced.get(name) === "none";
	if (seen.has(name)) return true;
	seen.add(name);
	const sources = decls.filter((d) => d.prop === name && !fallback(d));
	return sources.length > 0 && sources.every((d) => clears(d.value, seen));
}

describe("reduced transparency (#2401)", () => {
	it("clears every backdrop-filter of the kit through a token", () => {
		const filters = decls.filter((d) => d.prop === "backdrop-filter" && !fallback(d));
		expect(filters.length).toBeGreaterThan(10);
		expect(
			filters.filter((d) => !clears(d.value)).map((d) => `${d.file}: ${d.at}: ${d.value}`)
		).toEqual([]);
	});

	it("gives the chrome, rail, panel and overlay fills an opaque surface", () => {
		for (const token of [
			"--ca-chrome-bg",
			"--ca-glass-bg",
			"--ca-overlay-bg",
			"--ca-panel-bg",
			"--ca-upload-bg",
			"--ca-glass-tint",
			"--ca-glass-tint-chrome",
		])
			expect(forced.get(token)).toMatch(
				/^var\(--ca-surface-[\w-]+(, var\(--ca-surface-[\w-]+\))?\)$/
			);
		// Brand presets mix their glass fills by this share of the solid surface.
		expect(forced.get("--x-opaque")).toBe("100%");
	});
});
