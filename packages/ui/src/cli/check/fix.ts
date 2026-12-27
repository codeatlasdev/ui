/** `check --fix` (#3077): writes the edits findings carry. */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { CheckFinding, CheckResult } from "./types.ts";

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** `src` with every finding's fix written, the last first so the offsets before it stay true. */
export function applyEdits(src: string, findings: readonly CheckFinding[]): string {
	const edits = findings.flatMap((f) => f.edit ?? []).sort((a, b) => b.start - a.start);
	return edits.reduce((out, e) => out.slice(0, e.start) + e.text + out.slice(e.end), src);
}

/** Runs `check`, writes what it can, file by file, and checks again: the result is what is left. */
export function checkAndFix(
	cwd: string,
	check: () => CheckResult,
	err: (text: string) => void
): CheckResult {
	const result = check();
	const edited = result.findings.filter((f) => f.edit);
	for (const file of new Set(edited.map((f) => f.source.file))) {
		const path = resolve(cwd, file);
		const own = edited.filter((f) => f.source.file === file);
		writeFileSync(path, applyEdits(readFileSync(path, "utf8"), own));
	}
	if (!edited.length) return result;
	err(`fixed ${plural(edited.length, "finding")}`);
	return check();
}
