import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadGuardConfig } from "../ui-guard.ts";
import { type Catalog, CatalogError } from "./catalog.ts";
import { EMIT_TARGETS, emit } from "./emit.ts";
import { agentReport, CHECK_FORMATS, type CheckFormat, jsonReport, textReport } from "./format.ts";
import { changedFiles, type Git, runCheck } from "./run.ts";
import type { CheckResult } from "./types.ts";

/** What the `check` subcommand reads from the command line. */
export interface CheckArgs {
	/** Positional files and directories. */
	targets: string[];
	changed: boolean;
	format?: string;
	emit?: string;
}

/** Everything the command touches outside its arguments, so a test runs it in process. */
export interface CheckEnv {
	cwd: string;
	catalog: () => Catalog;
	out: (text: string) => void;
	err: (text: string) => void;
	/** The agent's hook input (JSON on stdin); read only for a `-stop` target. */
	readStdin?: () => Promise<string>;
	git?: Git;
	/** Writes the full findings list when `--emit` had to leave some out; returns where. */
	spill?: (text: string) => string;
}

/** Where the full list goes: one file per project in the temp directory, overwritten by each run. */
export function spillTo(cwd: string): (text: string) => string {
	return (text) => {
		const dir = join(tmpdir(), "codeatlas-ui-check");
		mkdirSync(dir, { recursive: true });
		const file = join(
			dir,
			`${createHash("sha1").update(resolve(cwd)).digest("hex").slice(0, 12)}.txt`
		);
		writeFileSync(file, `${text}\n`);
		return file;
	};
}

/**
 * `codeatlas-ui check [files...] [--changed] [--format text|json|agent] [--emit <agent>]`. Resolves to the exit
 * code: 0 clean (and always 0 under `--emit`, see `emit.ts`), 2 findings, 1 when the check could not run or a
 * file could not be read.
 */
export async function check(args: CheckArgs, env: CheckEnv): Promise<number> {
	const { cwd, out, err } = env;
	const format = (args.format ?? (args.emit ? "agent" : "text")) as CheckFormat;
	if (!CHECK_FORMATS.includes(format)) {
		err(`unknown --format "${args.format}" (text, json or agent)`);
		return 1;
	}
	if (args.emit && !EMIT_TARGETS.includes(args.emit)) {
		err(`unknown --emit "${args.emit}" (${EMIT_TARGETS.join(", ")})`);
		return 1;
	}
	if (args.changed && args.targets.length) {
		err("use either files or --changed, not both");
		return 1;
	}
	let targets = args.targets.length ? args.targets : ["src"];
	if (args.changed) {
		try {
			targets = changedFiles(cwd, env.git);
		} catch (e) {
			err(`--changed needs a git repository: ${(e as Error).message.split("\n")[0]}`);
			return 1;
		}
	}
	let result: CheckResult;
	try {
		const config = loadGuardConfig(resolve(cwd, "ui-guard.config.json"));
		result = targets.length
			? runCheck(targets, env.catalog(), { cwd, ...config })
			: { files: [], findings: [], errors: [] };
	} catch (e) {
		err(e instanceof CatalogError ? e.message : `could not check: ${(e as Error).message}`);
		return 1;
	}
	if (args.emit) {
		let stopHookActive = false;
		if (args.emit.endsWith("-stop") && env.readStdin) {
			try {
				stopHookActive = JSON.parse(await env.readStdin()).stop_hook_active === true;
			} catch {
				// No JSON on stdin (run by hand): there is no earlier continuation to respect.
			}
		}
		const text = emit(args.emit, result, {
			stopHookActive,
			spill: env.spill ?? spillTo(cwd),
			command: "codeatlas-ui check --changed",
		});
		if (text) out(text);
		return 0;
	}
	out(
		format === "json"
			? jsonReport(result)
			: format === "agent"
				? agentReport(result) || "✓ pass"
				: textReport(result)
	);
	return result.errors.length ? 1 : result.findings.length ? 2 : 0;
}
