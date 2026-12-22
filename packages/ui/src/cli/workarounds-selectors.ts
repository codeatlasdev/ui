// The `.ca-*` selectors of app CSS that target a part the library does not document as stable (`dist/parts.json`, #381).
import { readFileSync } from "node:fs";
import { type PartsData, stablePartNames } from "../lib/testing/parts.ts";
import { WORKAROUND_MARKER } from "./markers.ts";
import { relPosix } from "./paths.ts";

export interface Selector {
	line: number;
	/** 1-based column of the `.` of the class. */
	column: number;
	name: string;
}

export const STYLE_FILE = /\.(css|svelte|astro)$/;

/** `.ca-*` classes written in selectors: whole `.css` files, or the `<style>` blocks of a component. */
export function findSelectors(src: string, file: string): Selector[] {
	const blocks = file.endsWith(".css")
		? [{ start: 0, end: src.length }]
		: [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => {
				const start = (m.index ?? 0) + m[0].indexOf(">") + 1;
				return { start, end: start + m[1].length };
			});
	// Blank comments but keep their newlines, so an index into `bare` is an index into `src`.
	const bare = src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
	const out: Selector[] = [];
	for (const { start, end } of blocks) {
		const css = bare.slice(start, end);
		for (const rule of css.matchAll(/([^{};]+)\{/g))
			for (const c of rule[1].matchAll(/\.(ca-[A-Za-z0-9_-]+)/g)) {
				const at = start + (rule.index ?? 0) + (c.index ?? 0);
				const before = bare.slice(0, at);
				out.push({
					line: before.split("\n").length,
					column: at - before.lastIndexOf("\n"),
					name: c[1],
				});
			}
	}
	return out;
}

/** Selectors of `src` on `.ca-*` names that are not in `stable`, minus the ones a marker excuses. */
export function unstableSelectors(
	src: string,
	file: string,
	stable: ReadonlySet<string>
): Selector[] {
	const lines = src.split("\n");
	return findSelectors(src, file).filter(
		(s) =>
			!stable.has(s.name) &&
			![lines[s.line - 1], lines[s.line - 2]].some((l) => l && WORKAROUND_MARKER.test(l))
	);
}

/** Selectors on `.ca-*` names the library does not document as stable, minus the ones a marker excuses. */
export function scanSelectors(files: string[], data: PartsData, cwd: string) {
	const stable = stablePartNames(data);
	const out: { file: string; line: number; name: string }[] = [];
	for (const file of files.filter((p) => STYLE_FILE.test(p)))
		for (const s of unstableSelectors(readFileSync(file, "utf8"), file, stable))
			out.push({ file: relPosix(cwd, file), line: s.line, name: s.name });
	return out;
}
