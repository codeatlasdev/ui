import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

// `@codeatlasdev/ui/astro` and `/vite` are build-time entries: they import node:fs (the dev audit plugin, #1608), so a
// value import from one of them in island code fails hydration in dev ("Module node:fs has been externalized for
// browser compatibility", the Theme Studio on /theme/ rendered dead). Island code takes the same exports from the
// package root; a type-only import is erased and stays allowed.
const ROOT = join(import.meta.dir, "../../../..");
const CLIENT_DIRS = ["site/src/components", "site/src/demos"].map((d) => join(ROOT, d));
const SERVER_ENTRY = /^\s*import\s+(?!type\b)[^;]*?from\s+["']@codeatlasdev\/ui\/(astro|vite)["']/m;

function walk(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const p = join(dir, e.name);
		if (e.isDirectory()) return e.name === "node_modules" ? [] : walk(p);
		return /\.(svelte|ts)$/.test(e.name) && !/\.test\.|\.spec\./.test(e.name) ? [p] : [];
	});
}

describe("site island code", () => {
	it("imports nothing at runtime from the build-time entries", () => {
		const offenders = CLIENT_DIRS.flatMap(walk)
			.filter((f) => SERVER_ENTRY.test(readFileSync(f, "utf8")))
			.map((f) => relative(ROOT, f));
		expect(offenders).toEqual([]);
	});
});
