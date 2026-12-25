// `check --types` (#2473): the project's own `svelte-check`, keeping the diagnostics of the checked files in the
// shape of the other findings. No type checker of ours, no new dependency.
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { getRule } from "../../lib/rules/all.ts";
import { findingFrom } from "../../lib/rules/index.ts";
import { oneLine } from "../outside-text.ts";
import { projectOf, realOf, relPosix } from "../paths.ts";
import type { CheckResult } from "./types.ts";

/** Long enough for a large app; past it the answer says so instead of waiting. */
export const TYPES_TIMEOUT_MS = 120_000;
/** In a hook: agents end it at 60 s (agents/hooks.ts), and the findings that need no types with it. */
export const HOOK_TYPES_TIMEOUT_MS = 40_000;

/** How long a run may check types: 0 when it does not. A stop hook always does. */
export const typesTimeout = (args: { types?: boolean; emit?: string }): number =>
	args.emit?.endsWith("-stop") ? HOOK_TYPES_TIMEOUT_MS : args.types ? TYPES_TIMEOUT_MS : 0;

/** The output of `svelte-check --output machine-verbose` in `cwd`; `undefined` when it took more than `ms`. */
export type SvelteCheck = (cwd: string, ms: number) => string | undefined;

/** On a shared machine a program may be somebody else's: only this user's, the system's or the project owner's runs. */
export const ours = (
	bin: string,
	cwd: string,
	uidOf = (path: string) => statSync(path).uid
): boolean =>
	!process.getuid ||
	[bin, join(bin, "../..")].every((path) =>
		[0, process.getuid?.(), uidOf(cwd)].includes(uidOf(path))
	);

/** The entry script of the `svelte-check` `cwd` installs, in its own `node_modules` or a workspace root's. */
function installed(cwd: string): string | undefined {
	const top = projectOf(cwd);
	for (let dir = realOf(resolve(cwd)); ; dir = dirname(dir)) {
		const bin = join(dir, "node_modules/svelte-check/bin/svelte-check");
		if (existsSync(bin)) return bin;
		// Past the repository it would be a program somebody else left there (`/tmp/node_modules`).
		if (dir === top || dirname(dir) === dir) return undefined;
	}
}

const run =
	(bin: string): SvelteCheck =>
	(cwd, ms) => {
		const r = spawnSync(process.execPath, [bin, "--output", "machine-verbose"], {
			cwd,
			encoding: "utf8",
			timeout: ms,
			maxBuffer: 64 * 1024 * 1024,
		});
		if (r.error && (r.error as NodeJS.ErrnoException).code === "ETIMEDOUT") return undefined;
		return `${r.stdout ?? ""}`;
	};

interface Diagnostic {
	type: string;
	filename: string;
	start: { line: number; character: number };
	message: string;
}

/**
 * The type errors of `result.files`, added to its findings. `notes` says what was not checked or not listed: it is
 * never silent about it.
 */
export function addTypeErrors(
	cwd: string,
	result: CheckResult,
	svelteCheck?: SvelteCheck,
	ms = TYPES_TIMEOUT_MS
): { notes: string[] } {
	if (!result.files.length) return { notes: [] };
	const bin = svelteCheck ? undefined : installed(cwd);
	if (bin && !ours(bin, cwd))
		return { notes: ["types not checked: svelte-check belongs to another user of this machine"] };
	const check = svelteCheck ?? (bin && run(bin));
	if (!check) return { notes: ["types not checked: svelte-check is not installed"] };
	const output = check(cwd, ms);
	if (output === undefined)
		return { notes: [`types not checked: svelte-check took over ${ms / 1000} s`] };
	if (!/\bCOMPLETED\b/.test(output))
		return { notes: ["types not checked: svelte-check did not finish (run it to see why)"] };
	const wanted = new Set(result.files);
	const rule = getRule("type-error")!;
	let elsewhere = 0;
	for (const line of output.split("\n")) {
		const json = /^\d+ (\{.*\})\s*$/.exec(line)?.[1];
		if (!json) continue;
		const d = JSON.parse(json) as Diagnostic;
		if (d.type !== "ERROR") continue;
		const file = relPosix(cwd, resolve(cwd, d.filename));
		if (!wanted.has(file)) elsewhere++;
		else {
			const message = oneLine(
				d.message
					.split("\n")
					.map((l) => l.trim())
					.join(" ")
			);
			result.findings.push({
				...findingFrom(rule, message),
				source: { file, line: d.start.line + 1, column: d.start.character + 1 },
			});
		}
	}
	return {
		notes: elsewhere
			? [`${elsewhere} type error${elsewhere === 1 ? "" : "s"} in other files, not listed`]
			: [],
	};
}
