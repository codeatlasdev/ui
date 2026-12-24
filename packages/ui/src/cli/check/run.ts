import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isKitPackage } from "../native-control.ts";
import { isHiddenOrVendor, relPosix, walkFiles } from "../paths.ts";
import type { Catalog } from "./catalog.ts";
import { setsLanguage } from "./formatter-locale.ts";
import { navRouteFindings } from "./nav-routes.ts";
import { sheetImports } from "./sheets.ts";
import { type CheckOptions, checkSource, ParseError } from "./source.ts";
import { declaredTokens } from "./styling.ts";
import type { CheckResult } from "./types.ts";

/** The files the static check reads: components, Astro pages and style sheets. */
export const CHECKED = /\.(?:svelte|astro|css)$/;

/** The files that can import a style sheet: the checked ones plus scripts and HTML (`main.ts`, `app.html`). */
const IMPORTING = /\.(?:svelte|astro|css|[cm]?[jt]s|html)$/;

const collect = (path: string, test = CHECKED): string[] =>
	walkFiles(path, { skip: isHiddenOrVendor, test: (name) => test.test(name) });

/** `read`, called at most once. */
function once<T>(read: () => T): () => T {
	let value: { of: T } | undefined;
	return () => (value ??= { of: read() }).of;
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
export function changedFiles(cwd: string, run: Git = git, test = CHECKED): string[] {
	let tracked: string[];
	try {
		tracked = run(["diff", "--name-only", "--relative", "--diff-filter=d", "HEAD"], cwd);
	} catch {
		tracked = run(["ls-files", "--cached"], cwd);
	}
	const untracked = run(["ls-files", "--others", "--exclude-standard"], cwd);
	return [...new Set([...tracked, ...untracked])].filter((f) => test.test(f)).sort();
}

/**
 * Every file the check reads in the project: the tracked ones plus the untracked ones git does not ignore, as
 * `changedFiles` sees them, and only those that exist. The baseline is taken over this set so that `--changed`
 * compares like with like. Outside a repository: nothing is guessed, the caller gets an empty list.
 */
export function projectFiles(cwd: string, run: Git = git, test = CHECKED): string[] {
	try {
		const all = [
			...run(["ls-files", "--cached"], cwd),
			...run(["ls-files", "--others", "--exclude-standard"], cwd),
		];
		return [...new Set(all)].filter((f) => test.test(f) && existsSync(resolve(cwd, f))).sort();
	} catch {
		return [];
	}
}

export interface RunOptions extends CheckOptions {
	cwd?: string;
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
	options = { kit: isKitPackage(cwd) || undefined, ...options };
	for (const t of targets) {
		const path = resolve(cwd, t);
		if (!existsSync(path))
			result.errors.push({ file: relPosix(cwd, path), message: "no such file" });
	}
	const files = [...new Set(targets.flatMap((t) => collect(resolve(cwd, t))))].sort();
	// `unknown-token`: what the whole app declares, not only the files checked (`--changed` reads a few). Read
	// once, and only when a name is not the library's: the per-edit hook stays cheap (#2013).
	if (catalog.tokens && !options.declared) {
		let declared: Set<string> | undefined;
		const read = () => {
			if (declared) return declared;
			declared = new Set();
			const app = projectFiles(cwd).map((f) => resolve(cwd, f));
			for (const f of new Set([...(app.length ? app : collect(cwd)), ...files]))
				for (const name of declaredTokens(readFileSync(f, "utf8"))) declared.add(name);
			return declared;
		};
		options = { ...options, declared: read };
	}
	// `sheet-import` and `formatter-locale`: what the whole app imports and which language it sets, read once and only
	// when a checked file uses a class of an opt-in sheet or a formatter with no locale.
	const app = once(() => {
		const files = projectFiles(cwd, git, IMPORTING).map((f) => resolve(cwd, f));
		return (files.length ? files : collect(cwd, IMPORTING)).map((f) => readFileSync(f, "utf8"));
	});
	options = {
		sheets: once(() => new Set(app().flatMap(sheetImports))),
		translated: once(() => app().some(setsLanguage)),
		...options,
	};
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
	// The menu against the pages: the whole app's question, asked when a route is among what is checked.
	if (result.files.some((f) => f.startsWith("src/routes/"))) {
		const all = projectFiles(cwd, git, IMPORTING).map((f) => resolve(cwd, f));
		result.findings.push(...navRouteFindings(cwd, all.length ? all : collect(cwd, IMPORTING)));
	}
	return result;
}
