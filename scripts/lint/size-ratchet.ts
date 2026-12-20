#!/usr/bin/env bun
/**
 * `bun run lint:size` (#1690): no new god files, and the ones we have only shrink (engine: scripts/lint/ratchet.ts).
 *
 * A source file is held to the limits of the codeatlas-dx skill (`limitOf`): a component 200 lines, a module 150, a
 * store or composable (`*.svelte.ts`) 80. A file that was already longer has a ceiling in `scripts/lint/size-ratchet.json`.
 * Counted: `.svelte`, `.astro`, `.ts`, `.js` under the package's sources, CLIs and scripts, the repo scripts and the
 * site's sources. Not counted: tests and their harnesses, generated files, type declarations.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isGenerated } from "../lib/generated-paths.ts";
import { type Measure, runRatchet } from "./ratchet.ts";

const ROOT = join(import.meta.dir, "../..");
const ROOTS = [
	"packages/ui/src",
	"packages/ui/bin",
	"packages/ui/scripts",
	"scripts",
	"site/src",
	"site/scripts",
	"site/functions",
	"tools",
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

export const SIZE: Measure = {
	unit: "lines",
	limitOf,
	fix: "split it by concern (codeatlas-dx)",
	update: "bun run lint:size -- --update",
};

/** Lines of every counted file. */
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

if (import.meta.main)
	runRatchet(join(import.meta.dir, "size-ratchet.json"), measure(), SIZE, "size ratchet");
