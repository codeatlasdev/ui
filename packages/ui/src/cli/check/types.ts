import type { RuleFinding } from "../../lib/rules/types.ts";

export interface Edit {
	start: number;
	end: number;
	text: string;
}

/**
 * A finding of the static check: the ADR 0004 `Finding` (`rule`, `severity`, `check`, `why`, `fix` from the
 * registry, `fix` narrowed to the real name) with where in the source it is.
 */
export interface CheckFinding extends RuleFinding {
	source: { file: string; line: number; column: number };
	later?: true;
	/** What `check --fix` writes instead of the source from `start` to `end`. */
	edit?: Edit;
}

/** A file the check could not read or parse: it is not a pass. */
export interface CheckError {
	file: string;
	message: string;
}

/** The outcome of checking a set of files. */
export interface CheckResult {
	files: string[];
	findings: CheckFinding[];
	errors: CheckError[];
}
