#!/usr/bin/env bun
/**
 * `bun run lint:literals` (#1690): the library and the site hold themselves to the rule they give apps. Every value
 * is a token: a written-out colour, a raw px size or a rem/em spacing (the `hex`, `px` and `layout-css` rules of
 * `codeatlas-ui lint`, packages/ui/src/cli/ui-guard.ts) is counted per file on the ratchet engine (scripts/lint/ratchet.ts).
 * The library is also held to tokens for type, motion, z-index, opacity and font or screen lengths
 * (scripts/lint/css-values.ts).
 * A new file has none; a file that still has some has a ceiling in `scripts/lint/literal-ratchet.json` and only goes down.
 * A geometry the token scale lacks becomes a named component variable (`--ca-<component>-<property>: 3px` declared
 * once on the root): a custom property definition is the token, not a literal.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type GuardRule, guardSource } from "../../packages/ui/src/cli/ui-guard.ts";
import { isGenerated } from "../lib/generated-paths.ts";
import { writtenValues } from "./css-values.ts";
import { type Measure, runRatchet } from "./ratchet.ts";

const ROOT = join(import.meta.dir, "../..");
const LIB = "packages/ui/src/lib";
const ROOTS = [LIB, "site/src"];
/** The rules of `codeatlas-ui lint` that find a written-out value. */
export const LITERAL_RULES: readonly GuardRule[] = ["hex", "px", "layout-css"];
/** Not hand-written CSS: generated from TypeScript (the scale, the layout utilities, the presets). */
const GENERATED_CSS = /styles\/(breakpoints|layout)\.css$|styles\/presets\//;

export const counted = (path: string): boolean =>
	/\.(svelte|css|astro)$/.test(path) &&
	!/(^|\/)(tests?|__screenshots__)\//.test(path) &&
	!/\.test\.svelte$/.test(path) &&
	!GENERATED_CSS.test(path) &&
	!isGenerated(path);

export const LITERALS: Measure = {
	unit: "literal values",
	limitOf: () => 0,
	fix: "use a --ca-* token, or a named --ca-<component>-<property> for a geometry the scale lacks",
	command: "bun run lint:literals",
};

/** Written-out values of every counted file that has any. */
export function measure(): Record<string, number> {
	const now: Record<string, number> = {};
	const glob = new Bun.Glob("**/*.{svelte,css,astro}");
	for (const root of ROOTS)
		for (const f of glob.scanSync({ cwd: join(ROOT, root) })) {
			const path = `${root}/${f.split("\\").join("/")}`;
			if (!counted(path)) continue;
			const src = readFileSync(join(ROOT, path), "utf8");
			let n = guardSource(path, src, { rules: LITERAL_RULES }).length;
			// The token sheet is where the values are declared.
			if (root === LIB && path !== `${LIB}/styles/tokens.css`) n += writtenValues(path, src).length;
			if (n) now[path] = n;
		}
	return now;
}

if (import.meta.main)
	await runRatchet(
		join(import.meta.dir, "literal-ratchet.json"),
		measure,
		LITERALS,
		"literal ratchet"
	);
