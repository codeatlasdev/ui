/**
 * The session baseline (#1586, #1596): what the check finds when a session starts. A hook that runs after every
 * edit reports only what is NEW against it, so an agent is never asked to fix a defect it did not write and
 * never told "done" while its own are still there. `check --baseline` (and every `<agent>-start` hook) writes it;
 * `check --changed --emit` reads it.
 *
 * A finding is identified by file, rule and what was measured, not by line: an edit above it moves the line and
 * must not make it look new. The same finding twice in a file counts twice, so a copy of an old defect is new.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { CheckResult } from "./types.ts";

/** Where the baseline lives, relative to the project; `init --agents` ignores the directory in git. */
export const BASELINE_FILE = ".codeatlas/check-baseline.json";

export interface Baseline {
	version: 1;
	createdAt: string;
	/** Occurrences of each finding, by `findingKey`. */
	findings: Record<string, number>;
	/** Files that did not parse (or could not be read), by `errorKey`: a file already broken is not news either. */
	errors: Record<string, number>;
}

const findingKey = (f: CheckResult["findings"][number]) =>
	JSON.stringify([f.source.file, f.rule, f.measured]);
const errorKey = (e: CheckResult["errors"][number]) => JSON.stringify([e.file, e.message]);

const count = <T>(items: readonly T[], key: (item: T) => string): Record<string, number> => {
	const counts: Record<string, number> = {};
	for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
	return counts;
};

/** The baseline of `result`, taken over every checkable file of the project. */
export function makeBaseline(result: CheckResult, now = new Date()): Baseline {
	return {
		version: 1,
		createdAt: now.toISOString(),
		findings: count(result.findings, findingKey),
		errors: count(result.errors, errorKey),
	};
}

export function writeBaseline(cwd: string, baseline: Baseline): void {
	const file = join(cwd, BASELINE_FILE);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, `${JSON.stringify(baseline, null, 2)}\n`);
}

/** The baseline of `cwd`, or null when there is none or the file is not one (it is rewritten at the next session start). */
export function readBaseline(cwd: string): Baseline | null {
	try {
		const b = JSON.parse(readFileSync(join(cwd, BASELINE_FILE), "utf8"));
		return b?.version === 1 && b.findings && b.errors ? (b as Baseline) : null;
	} catch {
		return null;
	}
}

/** `result` without what the baseline already held, and how many findings that hid. */
export function withoutBaseline(
	result: CheckResult,
	baseline: Baseline
): { result: CheckResult; hidden: number } {
	const left = { ...baseline.findings };
	const leftErrors = { ...baseline.errors };
	const findings = result.findings.filter((f) => {
		const k = findingKey(f);
		if ((left[k] ?? 0) <= 0) return true;
		left[k]--;
		return false;
	});
	const errors = result.errors.filter((e) => {
		const k = errorKey(e);
		if ((leftErrors[k] ?? 0) <= 0) return true;
		leftErrors[k]--;
		return false;
	});
	return {
		result: { files: result.files, findings, errors },
		hidden: result.findings.length - findings.length,
	};
}
