import { type Dirent, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * `relative(from, to)` with `/` on every OS (#1243). Reports print it, and allow-lists, configs and tests compare
 * it with `src/a.svelte`; Windows' `src\a.svelte` matched none of them. File-system calls keep native paths.
 */
export const relPosix = (from: string, to: string): string =>
	relative(from, to).split(sep).join("/");

/** The 1-based line of `offset` in `src`: the `file:line` every report prints. */
export const lineOf = (src: string, offset: number): number =>
	src.slice(0, offset).split("\n").length;

/** Skips `node_modules` and anything starting with `.` (`.git`, `.svelte-kit`, `.DS_Store`). */
export const isHiddenOrVendor = (name: string): boolean =>
	name === "node_modules" || name.startsWith(".");

export interface WalkOptions {
	/** Keeps a file by its name (not its path). Default: every file. */
	test?: (name: string) => boolean;
	/** Skips a file or a whole directory by its name. Default: nothing. */
	skip?: (name: string) => boolean;
}

const isDir = (e: Dirent, path: string): boolean =>
	e.isDirectory() ||
	(e.isSymbolicLink() && !!statSync(path, { throwIfNoEntry: false })?.isDirectory());

/**
 * The files under `root` (absolute when `root` is), each directory in name order so the list is the same on
 * every OS. A `root` that is a file is `[root]`; one that does not exist is `[]`.
 */
export function walkFiles(root: string, { test, skip }: WalkOptions = {}): string[] {
	const top = statSync(root, { throwIfNoEntry: false });
	if (!top) return [];
	if (!top.isDirectory()) return [root];
	const out: string[] = [];
	const visit = (dir: string): void => {
		const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
			a.name < b.name ? -1 : a.name > b.name ? 1 : 0
		);
		for (const e of entries) {
			if (skip?.(e.name)) continue;
			const path = join(dir, e.name);
			if (isDir(e, path)) visit(path);
			else if (!test || test(e.name)) out.push(path);
		}
	};
	visit(root);
	return out;
}
