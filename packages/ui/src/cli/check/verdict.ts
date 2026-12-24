import { getRule } from "../../lib/rules/index.ts";
import { LATER_RULES, laterNote } from "../later-rules.ts";
import type { CheckResult } from "./types.ts";

/**
 * The exit code of a run and what a person should know beside the findings. An advisory finding, and a rule newer than
 * the last minor without `--strict`, is listed and never fails the run. A pass says what it did not look at: a type
 * error is `svelte-check`'s, and an agent stopped at the pass.
 */
export function verdict(
	{ findings, errors }: CheckResult,
	{ strict, types }: { strict?: boolean; types?: boolean }
): { code: 0 | 1 | 2; notes: string[] } {
	const counted = findings.filter((f) => !getRule(f.rule)?.advisory);
	const spared = strict ? 0 : counted.filter((f) => f.later || LATER_RULES.has(f.rule)).length;
	const notes = spared ? [laterNote(spared)] : [];
	if (!types && !findings.length && !errors.length) notes.push("types not checked: add --types");
	return { code: errors.length ? 1 : counted.length > spared ? 2 : 0, notes };
}
