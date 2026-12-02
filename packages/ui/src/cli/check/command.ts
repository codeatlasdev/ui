import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { peerChecker } from "../optional-peers.ts";
import { loadGuardConfig } from "../ui-guard.ts";
import {
	BASELINE_FILE,
	makeBaseline,
	readBaseline,
	withoutBaseline,
	writeBaseline,
} from "./baseline.ts";
import { type Catalog, CatalogError } from "./catalog.ts";
import { EMIT_TARGETS, emit } from "./emit.ts";
import { agentReport, CHECK_FORMATS, type CheckFormat, jsonReport, textReport } from "./format.ts";
import { changedFiles, type Git, projectFiles, runCheck } from "./run.ts";
import { clearStop, nextRound, readStop, type StopInput, writeStop } from "./stop.ts";
import type { CheckResult } from "./types.ts";

/** What the `check` subcommand reads from the command line. */
export interface CheckArgs {
	/** Positional files and directories. */
	targets: string[];
	changed: boolean;
	format?: string;
	emit?: string;
	/** Record the baseline of the whole project (what a `<agent>-start` hook does too) and exit. */
	baseline?: boolean;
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
	/** The clock, in epoch milliseconds. */
	now?: () => number;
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

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The hook input of a `-stop` target; null when there is none or it is not JSON. */
async function stopInput(env: CheckEnv): Promise<StopInput | null> {
	try {
		const parsed = JSON.parse((await env.readStdin?.()) ?? "");
		return parsed && typeof parsed === "object" ? parsed : null;
	} catch {
		return null;
	}
}

/**
 * `codeatlas-ui check [files...] [--changed] [--format text|json|agent] [--emit <agent>] [--baseline]`. Resolves to
 * the exit code: 0 clean (and always 0 under `--emit`, see `emit.ts`), 2 findings, 1 when the check could not run
 * or a file could not be read.
 *
 * Under `--emit` the findings are the ones that are new against the session baseline (`baseline.ts`); without a
 * baseline every finding is listed and the message says so.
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
	const start = args.baseline || args.emit?.endsWith("-start");
	if (start && (args.changed || args.targets.length)) {
		err("--baseline checks the whole project: give no files and no --changed");
		return 1;
	}
	let targets = args.targets.length ? args.targets : ["src"];
	if (start) targets = projectFiles(cwd, env.git);
	else if (args.changed) {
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
			? runCheck(targets, env.catalog(), { cwd, ...config, peerInstalled: peerChecker(cwd) })
			: { files: [], findings: [], errors: [] };
	} catch (e) {
		err(e instanceof CatalogError ? e.message : `could not check: ${(e as Error).message}`);
		return 1;
	}
	const now = env.now?.() ?? Date.now();
	if (start) {
		writeBaseline(cwd, makeBaseline(result, new Date(now)));
		clearStop(cwd);
		if (args.emit) out(emit(args.emit, result));
		else
			out(
				`baseline: ${plural(result.findings.length, "finding")} in ${plural(result.files.length, "file")} recorded in ${BASELINE_FILE}`
			);
		return 0;
	}
	if (args.emit) {
		let note: string | undefined;
		const baseline = readBaseline(cwd);
		if (baseline) {
			const rest = withoutBaseline(result, baseline);
			result = rest.result;
			if (rest.hidden)
				note = `${plural(rest.hidden, "finding")} already there when the session started ${rest.hidden === 1 ? "is" : "are"} not listed.`;
		} else if (result.findings.length || result.errors.length)
			note = `No session baseline (\`codeatlas-ui check --baseline\` records one): every finding is listed, including any that were already there.`;
		const clean = !result.findings.length && !result.errors.length;
		let stopRound: number | undefined;
		if (args.emit.endsWith("-stop")) {
			if (clean) clearStop(cwd);
			else {
				stopRound = nextRound(await stopInput(env), readStop(cwd), now);
				writeStop(cwd, { rounds: stopRound, at: now });
			}
		}
		const text = emit(args.emit, result, {
			stopRound,
			note,
			err,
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
