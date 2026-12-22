// The `doctor` checks of whether anything runs the static guard on this app: its own scripts, or a workspace root's
// (#2220), in the command itself or in the file it runs.
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import type { Finding } from "./doctor.ts";
import { workspaceApps } from "./init-workspace.ts";
import { lineOf, relPosix } from "./paths.ts";

/** `codeatlas-ui check`, `bunx @codeatlasdev/ui check`, `["codeatlas-ui", "check"]`: whichever way it is spelled. */
const runs = (command: string) =>
	new RegExp(`(?:codeatlas-ui|@codeatlasdev/ui)["'\`,\\s]+(?:${command})\\b`);
const CHECK = runs("check");
const LINT = runs("lint");
const SELECTORS = runs("workarounds");
/** A file of the repository a command names: `bun scripts/check.ts`, `sh ./ci/ui.sh`. */
const FILE = /(?:^|[\s"'=])((?:\.\/)?[\w@./-]+\.(?:[cm]?[jt]s|sh))\b/g;

const packageOf = (dir: string): { name?: string; scripts?: Record<string, string> } =>
	existsSync(join(dir, "package.json"))
		? JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
		: {};

/** Each script of the package in `dir`, with the text of the files it runs. */
const commandsOf = (dir: string): string[] =>
	Object.values(packageOf(dir).scripts ?? {}).map((script) =>
		[...script.matchAll(FILE)]
			.map((m) => join(dir, m[1]))
			.filter((f) => existsSync(f) && statSync(f).isFile())
			.reduce((text, f) => `${text}\n${readFileSync(f, "utf8")}`, script)
	);

/** The workspace root above `app` and the path of `app` in it, when it is one of its packages. */
function workspaceOf(app: string): { root: string; path: string; apps: string[] } | undefined {
	for (let root = dirname(app); root !== dirname(root); root = dirname(root)) {
		const apps = workspaceApps(root);
		if (!apps) continue;
		const path = relative(root, app).split(sep).join("/");
		return apps.includes(path) ? { root, path, apps } : undefined;
	}
	return undefined;
}

/**
 * The commands that reach this app: its own, and the workspace root's, except one that names other apps and not this one
 * (`cd apps/admin && codeatlas-ui check` guards nothing here).
 */
export function guardCommands(app: string): string[] {
	const ws = workspaceOf(app);
	if (!ws) return commandsOf(app);
	const names = (path: string) =>
		[path, basename(path), packageOf(join(ws.root, path)).name].filter((n) => n !== undefined);
	const mentions = (text: string, path: string) =>
		names(path).some((n) =>
			new RegExp(`(?<![\\w-])${n.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(?![\\w-])`).test(text)
		);
	const others = ws.apps.filter((a) => a !== ws.path);
	return [
		...commandsOf(app),
		...commandsOf(ws.root).filter(
			(text) => mentions(text, ws.path) || !others.some((a) => mentions(text, a))
		),
	];
}

const FIX = 'add "check:ui": "codeatlas-ui check" to the package.json scripts and run it in CI';

/** A `.ca-*` selector in app CSS with no gate: `check` is that gate, or `workarounds --strict`. */
export function selectorFinding(files: string[], root: string, commands: string[]): Finding[] {
	if (commands.some((c) => CHECK.test(c) || SELECTORS.test(c))) return [];
	for (const file of files.filter((f) => /\.(css|svelte|astro)$/.test(f))) {
		const src = readFileSync(file, "utf8");
		const m = src.match(/(^|[\s,>}:)])\.ca-[a-z][\w-]*\s*[{,:.[]/m);
		if (m?.index !== undefined)
			return [
				{
					id: "ca-selectors",
					level: "warn",
					message: "app CSS targets .ca-* classes and no script checks they are stable parts",
					fix: FIX,
					file: relPosix(root, file),
					line: lineOf(src, m.index),
				},
			];
	}
	return [];
}

/** An app no script guards has no gate on hex colors, raw px, unknown props or literal text in its templates. */
export function lintGuardFinding(commands: string[]): Finding[] {
	return commands.some((c) => CHECK.test(c) || LINT.test(c) || c.includes("ui-guard"))
		? []
		: [
				{
					id: "lint-guard",
					level: "warn",
					message:
						"no script runs the UI check: unknown props and tokens, hex colors, raw px and literal text go unseen",
					fix: `${FIX} (init --with lint --write does it)`,
				},
			];
}
