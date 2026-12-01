import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { relPosix } from "../paths.ts";
import type { GuardOptions } from "../ui-guard.ts";
import type { Catalog } from "./catalog.ts";
import { checkSource, ParseError } from "./source.ts";
import type { CheckResult } from "./types.ts";

/** The files the static check reads: components, Astro pages and style sheets. */
export const CHECKED = /\.(?:svelte|astro|css)$/;

function collect(path: string): string[] {
	if (!existsSync(path)) return [];
	if (statSync(path).isFile()) return [path];
	return readdirSync(path, { withFileTypes: true }).flatMap((e) =>
		e.name === "node_modules" || e.name.startsWith(".")
			? []
			: e.isDirectory()
				? collect(join(path, e.name))
				: CHECKED.test(e.name)
					? [join(path, e.name)]
					: []
	);
}

/** Runs `git` in `cwd` and returns its lines; a directory that is not a repository throws. */
export type Git = (args: string[], cwd: string) => string[];

const git: Git = (args, cwd) =>
	execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
		.split("\n")
		.filter(Boolean);

/**
 * The files changed against `HEAD` (staged or not, deleted ones left out) plus the untracked ones that are
 * not ignored, relative to `cwd`, as the check reads them. A repository with no commit yet has no `HEAD`:
 * every tracked file counts as changed.
 */
export function changedFiles(cwd: string, run: Git = git): string[] {
	let tracked: string[];
	try {
		tracked = run(["diff", "--name-only", "--relative", "--diff-filter=d", "HEAD"], cwd);
	} catch {
		tracked = run(["ls-files", "--cached"], cwd);
	}
	const untracked = run(["ls-files", "--others", "--exclude-standard"], cwd);
	return [...new Set([...tracked, ...untracked])].filter((f) => CHECKED.test(f)).sort();
}

/**
 * Every file the check reads in the project: the tracked ones plus the untracked ones git does not ignore, as
 * `changedFiles` sees them, and only those that exist. The baseline is taken over this set so that `--changed`
 * compares like with like. Outside a repository: nothing is guessed, the caller gets an empty list.
 */
export function projectFiles(cwd: string, run: Git = git): string[] {
	try {
		const all = [
			...run(["ls-files", "--cached"], cwd),
			...run(["ls-files", "--others", "--exclude-standard"], cwd),
		];
		return [...new Set(all)].filter((f) => CHECKED.test(f) && existsSync(resolve(cwd, f))).sort();
	} catch {
		return [];
	}
}

export interface RunOptions extends GuardOptions {
	cwd?: string;
	/** Skip the `ui-guard` rules. */
	guard?: boolean;
}

/**
 * Checks `targets` (files or directories, relative to `cwd`). A file that is missing or that Svelte cannot
 * parse is listed in `errors`, never silently passed.
 */
export function runCheck(
	targets: readonly string[],
	catalog: Catalog,
	{ cwd = process.cwd(), ...options }: RunOptions = {}
): CheckResult {
	const result: CheckResult = { files: [], findings: [], errors: [] };
	for (const t of targets) {
		const path = resolve(cwd, t);
		if (!existsSync(path))
			result.errors.push({ file: relPosix(cwd, path), message: "no such file" });
	}
	const files = [...new Set(targets.flatMap((t) => collect(resolve(cwd, t))))].sort();
	for (const abs of files) {
		const file = relPosix(cwd, abs);
		result.files.push(file);
		try {
			result.findings.push(...checkSource(file, readFileSync(abs, "utf8"), catalog, options));
		} catch (e) {
			if (e instanceof ParseError)
				result.errors.push({
					file,
					message: `does not parse: ${e.message.slice(file.length + 1)}`,
				});
			else result.errors.push({ file, message: (e as Error).message });
		}
	}
	return result;
}
