// Runs the UI guard (ui-guard.ts) over files and directories and prints what it found: `codeatlas-ui lint`.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isKitPackage } from "./native-control.ts";
import { isHiddenOrVendor, relPosix, walkFiles } from "./paths.ts";
import { type GuardOptions, guardSource, SCRIPT } from "./ui-guard.ts";

/** Tests and type declarations do not navigate the app. */
const NOT_APP_CODE = /\.(?:test|spec)\.[cm]?[jt]s$|\.d\.[cm]?ts$/;
const SOURCE = /\.(svelte|astro|css)$/;
const collect = (path: string): string[] =>
	walkFiles(path, {
		skip: isHiddenOrVendor,
		test: (name) => SOURCE.test(name) || (SCRIPT.test(name) && !NOT_APP_CODE.test(name)),
	});

export interface RunGuardOptions extends GuardOptions {
	cwd?: string;
	log?: (line: string) => void;
	/** Print `{ findings, allowed, off }` instead of lines. */
	json?: boolean;
}

/** 0 on a clean tree, 1 when any rule fired. */
export function runGuard(
	targets: string[],
	{ cwd = process.cwd(), log = console.log, json, ...options }: RunGuardOptions = {}
): number {
	const kit = isKitPackage(cwd) || undefined;
	const files = [...new Set(targets.flatMap((t) => collect(resolve(cwd, t))))];
	const all = files.flatMap((file) =>
		guardSource(relPosix(cwd, file), readFileSync(file, "utf8"), { ...options, kit })
	);
	const findings = all.filter((v) => !v.allowed);
	if (json) {
		log(
			JSON.stringify(
				{ findings, allowed: all.filter((v) => v.allowed), off: options.off ?? [] },
				null,
				2
			)
		);
		return findings.length ? 1 : 0;
	}
	for (const v of all)
		log(
			v.allowed
				? `allowed: ${v.file}:${v.line} ${v.rule} (allow in ui-guard.config.json)`
				: `${v.file}:${v.line} ${v.rule} ${v.message}`
		);
	const n = findings.length;
	log(n ? `\n${n} finding${n === 1 ? "" : "s"}.` : "ui guard: clean.");
	return n ? 1 : 0;
}
