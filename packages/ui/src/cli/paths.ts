import {
	type Dirent,
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readlinkSync,
	realpathSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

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

/** The real path of `path`, also when it, or what a link on the way names, does not exist yet. */
export function realOf(path: string, hops = 0): string {
	try {
		return realpathSync(path);
	} catch {
		const up = dirname(path);
		if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() && hops < 40)
			return realOf(resolve(realpathSync(up), readlinkSync(path)), hops + 1);
		return up === path ? path : join(realOf(up, hops), basename(path));
	}
}

/** The repository `dir` is in (the nearest folder up with `.git`), else `dir` itself. */
export function projectOf(dir: string): string {
	const start = realOf(resolve(dir));
	for (let at = start; ; at = dirname(at)) {
		if (existsSync(join(at, ".git"))) return at;
		if (at === dirname(at)) return start;
	}
}

/**
 * True when `path` (against `dir`), with every link followed, stays in the repository of `dir` and out of its
 * `.git`: a link to a workspace package is the project, one to `~/.zshrc` is not.
 */
export function isInProject(dir: string, path: string): boolean {
	const rel = relative(projectOf(dir), realOf(resolve(dir, path)));
	const parts = rel.split(sep);
	return !isAbsolute(rel) && parts[0] !== ".." && !parts.includes(".git");
}

/**
 * Throws when writing `file` (against `dir`) would go through a link out of the project: a repository can commit
 * one. A file the caller named outside `dir` is judged against its own folder.
 */
export function assertWritable(dir: string, file: string): void {
	const abs = resolve(dir, file);
	const rel = relative(resolve(dir), abs);
	const root = rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel) ? dirname(abs) : dir;
	if (!isInProject(root, abs))
		throw new Error(
			`not writing ${abs}: a link leaves the project (it leads to ${realOf(abs)}). Put a real file or folder there.`
		);
}

/** `writeFileSync` for a file of the project: makes its folder, never writes through a link that leaves it. */
export function writeInside(dir: string, file: string, data: string): void {
	assertWritable(dir, file);
	const abs = resolve(dir, file);
	mkdirSync(dirname(abs), { recursive: true });
	writeFileSync(abs, data);
}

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
 * every OS. A `root` that is a file is `[root]`; one that does not exist is `[]`. A link that leaves the project
 * of `root` is skipped.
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
			if (e.isSymbolicLink() && !isInProject(root, path)) continue;
			if (isDir(e, path)) visit(path);
			else if (!test || test(e.name)) out.push(path);
		}
	};
	visit(root);
	return out;
}
