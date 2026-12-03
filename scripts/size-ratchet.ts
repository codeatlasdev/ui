#!/usr/bin/env bun
/**
 * `bun run lint:size` (#1690): no new god files, and the ones we have only shrink.
 *
 * A source file is held to the limits of the codeatlas-dx skill (`limitOf`): a component 200 lines, a module
 * 150, a store or composable (`*.svelte.ts`) 80. A file that was already longer when the ratchet started has a
 * ceiling in `scripts/size-ratchet.json` and may never grow past it. `--update` lowers every ceiling to the
 * current count and drops the entries of files that fit or are gone; it never raises one. Raising a ceiling is
 * the owner's call, as for `size-limit.json`: split the file instead.
 *
 * Counted: `.svelte`, `.astro`, `.ts`, `.js` under the package's sources, CLIs and scripts, the repo scripts
 * and the site's sources. Not counted: tests and their harnesses, generated files, type declarations.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isGenerated } from "./generated-paths.ts";

const ROOT = join(import.meta.dir, "..");
const CEILINGS = join(import.meta.dir, "size-ratchet.json");
const ROOTS = [
	"packages/ui/src",
	"packages/ui/bin",
	"packages/ui/scripts",
	"scripts",
	"site/src",
	"site/scripts",
	"site/functions",
];
const SKIP_DIR = /(^|\/)(node_modules|dist|tests|__screenshots__|__traces__|\.svelte-kit)\//;
const TEST = /\.(test|spec|slow|e2e)\.|\.test\.svelte$|\.d\.ts$/;

/** The most lines a file of this kind may have (the codeatlas-dx skill's table). */
export const limitOf = (path: string): number =>
	path.endsWith(".svelte.ts") ? 80 : /\.(svelte|astro)$/.test(path) ? 200 : 150;

export const counted = (path: string): boolean =>
	/\.(svelte|astro|ts|js)$/.test(path) &&
	!SKIP_DIR.test(path) &&
	!TEST.test(path) &&
	!isGenerated(path);

const LOWER = "run `bun run lint:size -- --update` to lower its ceiling";

/** One message per file over its limit or ceiling, and per ceiling that no longer matches the tree. */
export function checkSizeRatchet(
	now: Record<string, number>,
	ceiling: Record<string, number>
): string[] {
	const out: string[] = [];
	for (const [file, lines] of Object.entries(now)) {
		const max = ceiling[file];
		if (max === undefined && lines > limitOf(file))
			out.push(
				`${file}: ${lines} lines, a new file holds at most ${limitOf(file)}: split it by concern (codeatlas-dx)`
			);
		else if (max !== undefined && lines > max)
			out.push(
				`${file}: ${lines} lines, ceiling ${max}: split it instead of growing it (raising a ceiling is the owner's call)`
			);
	}
	for (const [file, max] of Object.entries(ceiling)) {
		const lines = now[file];
		if (lines === undefined) out.push(`${file}: gone or no longer counted: ${LOWER}`);
		else if (lines < max) out.push(`${file}: ${lines} lines, ceiling ${max}: ${LOWER}`);
	}
	return out;
}

/** Lowers each ceiling to the current count and drops files that fit their limit or are gone. */
export function lowerCeilings(
	now: Record<string, number>,
	ceiling: Record<string, number>
): Record<string, number> {
	const out: Record<string, number> = {};
	for (const [file, max] of Object.entries(ceiling)) {
		const lines = now[file];
		if (lines !== undefined && lines > limitOf(file)) out[file] = Math.min(max, lines);
	}
	return out;
}

export function measure(): Record<string, number> {
	const now: Record<string, number> = {};
	const glob = new Bun.Glob("**/*.{svelte,astro,ts,js}");
	for (const root of ROOTS)
		for (const f of glob.scanSync({ cwd: join(ROOT, root) })) {
			const path = `${root}/${f.split("\\").join("/")}`;
			if (!counted(path)) continue;
			const text = readFileSync(join(ROOT, path), "utf8");
			now[path] = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
		}
	return now;
}

if (import.meta.main) {
	const now = measure();
	const ceiling: Record<string, number> = JSON.parse(readFileSync(CEILINGS, "utf8"));
	if (process.argv.includes("--update")) {
		const lowered = lowerCeilings(now, ceiling);
		const sorted = Object.fromEntries(
			Object.entries(lowered).sort(([a], [b]) => a.localeCompare(b))
		);
		writeFileSync(CEILINGS, `${JSON.stringify(sorted, null, "\t")}\n`);
		console.log(
			`lint:size: ${Object.keys(sorted).length} ceilings, lowered to the current counts (never raised)`
		);
	}
	const problems = checkSizeRatchet(now, JSON.parse(readFileSync(CEILINGS, "utf8")));
	for (const p of problems) console.error(`[size ratchet] ${p}`);
	if (problems.length) {
		console.error(`\n${problems.length} size ratchet violation(s)`);
		process.exit(1);
	}
	console.log(`lint:size: ok (${Object.keys(now).length} files)`);
}
