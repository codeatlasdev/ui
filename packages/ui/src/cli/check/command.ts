import { resolve } from "node:path";
import { getRule } from "../../lib/rules/all.ts";
import { findDevUrl } from "../dev-url.ts";
import { I18N_QUIET_NOTE, quietI18n } from "../i18n-quiet.ts";
import { LATER_RULES, laterNote } from "../later-rules.ts";
import { peerChecker } from "../optional-peers.ts";
import { loadGuardConfig, offNote } from "../ui-guard-config.ts";
import { BASELINE_FILE, makeBaseline, writeBaseline } from "./baseline.ts";
import { type Catalog } from "./catalog.ts";
import { emitChecked } from "./emit-run.ts";
import { EMIT_TARGETS, emit } from "./emit.ts";
import { agentReport, CHECK_FORMATS, type CheckFormat, jsonReport, textReport } from "./format.ts";
import { CatalogError } from "./load-catalog.ts";
import { changedFiles, type Git, projectFiles, runCheck } from "./run.ts";
import type { StopAuditResult } from "./stop-audit.ts";
import { clearStop } from "./stop.ts";
import { addTypeErrors, type SvelteCheck, typesTimeout } from "./type-check.ts";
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
	/** `--profile web|native`: wins over the config file's (#1797). */
	profile?: string;
	/** `--types`: the project's `svelte-check` too, for the checked files (on for a `-stop` hook). */
	types?: boolean;
	/** `--strict`: the rules new in 5.3 fail the run too (`later-rules.ts`). */
	strict?: boolean;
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
	/** The audit a clean `-stop` runs on the changed routes (`stop-audit.ts`); replaced in tests. */
	stopAudit?: (cwd: string) => Promise<StopAuditResult>;
	/** Runs `svelte-check` (`--types`); replaced in tests. */
	svelteCheck?: SvelteCheck;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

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
	if (args.baseline && !args.emit && !targets.length) {
		err(
			"--baseline records the files git knows, and there is none here: run it in the app's repository"
		);
		return 1;
	}
	if (args.changed) {
		try {
			targets = changedFiles(cwd, env.git);
		} catch (e) {
			err(`--changed needs a git repository: ${(e as Error).message.split("\n")[0]}`);
			return 1;
		}
	}
	let result: CheckResult;
	let audits = true;
	let quieted = false;
	try {
		const config = loadGuardConfig(resolve(cwd, "ui-guard.config.json"), args.profile);
		audits = config.stopAudit;
		if (config.off.length) err(offNote(config));
		result = targets.length
			? runCheck(targets, env.catalog(), { cwd, ...config, peerProblem: peerChecker(cwd) })
			: { files: [], findings: [], errors: [] };
		quieted = quietI18n(result, cwd, config.i18nOn);
		// Before a stop, a changed screen that does not compile is the finding that matters (#2473).
		const ms = typesTimeout(args);
		if (ms) for (const note of addTypeErrors(cwd, result, env.svelteCheck, ms).notes) err(note);
	} catch (e) {
		err(e instanceof CatalogError ? e.message : `could not check: ${(e as Error).message}`);
		return 1;
	}
	if (quieted && !args.emit) err(I18N_QUIET_NOTE);
	const now = env.now?.() ?? Date.now();
	if (start) {
		writeBaseline(cwd, makeBaseline(result, new Date(now)));
		clearStop(cwd);
		if (args.emit) out(emit(args.emit, result, { start: { dev: findDevUrl(cwd), audits } }));
		else if (format === "json")
			out(JSON.stringify({ baseline: BASELINE_FILE, findings: result.findings.length }));
		else
			out(
				`baseline: ${plural(result.findings.length, "finding")} in ${plural(result.files.length, "file")} recorded in ${BASELINE_FILE}`
			);
		return 0;
	}
	if (args.emit) {
		await emitChecked(args.emit, result, env, audits, now);
		return 0;
	}
	out(
		format === "json"
			? jsonReport(result)
			: format === "agent"
				? agentReport(result) || "✓ pass"
				: textReport(result)
	);
	// A pass says what it did not look at: a type error is `svelte-check`'s, and an agent stopped at the pass.
	if (format === "text" && !args.types && !result.findings.length && !result.errors.length)
		err("types not checked: add --types");
	// An advisory finding, and a rule newer than the last minor without `--strict`, is listed and never fails the run.
	const counted = result.findings.filter((f) => !getRule(f.rule)?.advisory);
	const spared = args.strict ? 0 : counted.filter((f) => f.later || LATER_RULES.has(f.rule)).length;
	if (spared) err(laterNote(spared));
	return result.errors.length ? 1 : counted.length > spared ? 2 : 0;
}
