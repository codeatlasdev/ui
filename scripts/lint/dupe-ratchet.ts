#!/usr/bin/env bun
/**
 * `bun run lint:dupes` (#1727): copied code does not come back. jscpd's detector (@jscpd/core, the engine behind the
 * `jscpd` CLI) finds blocks of at least `MIN_LINES` lines and `MIN_TOKENS` tokens that appear twice; each file is
 * counted once per copied block it holds, on the ratchet engine (scripts/lint/ratchet.ts). A new file has none; a file
 * that still has some has a ceiling in `scripts/lint/dupe-ratchet.json` and only goes down.
 *
 * Not counted: the docs demos (`site/src/demos`, `demos-changelog`), self-contained on purpose: an agent copies one
 * demo whole, so two demos may share a few lines. Generated files and screenshots are skipped.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Detector, getDefaultOptions, type IClone, MemoryStore } from "@jscpd/core";
import { getFormatByFile, Tokenizer } from "@jscpd/tokenizer";
import { isGenerated } from "../lib/generated-paths.ts";
import { type Measure, runRatchet } from "./ratchet.ts";

const ROOT = join(import.meta.dir, "../..");
/** The thresholds of the review that started this (#1721-#1724): smaller blocks are mostly imports and props. */
export const MIN_LINES = 9;
export const MIN_TOKENS = 60;
const ROOTS = [
	"packages/ui/src",
	"packages/ui/bin",
	"packages/ui/scripts",
	"packages/ui/tests",
	"scripts",
	"site/src",
	"site/functions",
];
const SKIP =
	/(^|\/)(node_modules|dist|__screenshots__|__traces__)\/|^site\/src\/(demos|demos-changelog)\//;

export const counted = (path: string): boolean =>
	/\.(svelte|astro|ts|js|css)$/.test(path) &&
	!SKIP.test(path) &&
	!/\.d\.ts$/.test(path) &&
	!isGenerated(path);

export const DUPES: Measure = {
	unit: "copied blocks",
	limitOf: () => 0,
	fix: "move the shared part to one module, snippet, component or stylesheet and use it from both",
	update: "bun run lint:dupes -- --update",
};

/** Copied blocks per file: each clone counts once for each side (twice when both sides are in the same file). */
export function countByFile(clones: readonly IClone[]): Record<string, number> {
	const out: Record<string, number> = {};
	for (const c of clones)
		for (const side of [c.duplicationA.sourceId, c.duplicationB.sourceId])
			out[side] = (out[side] ?? 0) + 1;
	return out;
}

export async function measure(): Promise<Record<string, number>> {
	const options = {
		...getDefaultOptions(),
		minLines: MIN_LINES,
		minTokens: MIN_TOKENS,
		silent: true,
	};
	const detector = new Detector(new Tokenizer(), new MemoryStore(), [], options);
	const clones: IClone[] = [];
	const glob = new Bun.Glob("**/*.{svelte,astro,ts,js,css}");
	for (const root of ROOTS)
		for (const f of [...glob.scanSync({ cwd: join(ROOT, root) })].sort()) {
			const path = `${root}/${f.split("\\").join("/")}`;
			const format = getFormatByFile(path);
			if (!format || !counted(path)) continue;
			clones.push(...(await detector.detect(path, readFileSync(join(ROOT, path), "utf8"), format)));
		}
	return countByFile(clones);
}

if (import.meta.main)
	runRatchet(join(import.meta.dir, "dupe-ratchet.json"), await measure(), DUPES, "dupe ratchet");
