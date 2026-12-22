/** Decisions of scripts/workflow/issue-land.ts, without git or gh (tests: tooling/issue-workflow.test.ts). */
import { isGenerated } from "../lib/generated-paths.ts";

/** Conflicted paths a land may not resolve itself: every one that is not generated (generated ones are rebuilt). */
export const manualConflicts = (paths: string[]): string[] => paths.filter((p) => !isGenerated(p));

/**
 * Why this branch cannot land yet, asked before the wait for a free machine (#2159). A commit the `commit-msg` hook
 * refused leaves both: the work uncommitted, and a PR that holds only the empty `chore: start` commit.
 */
export function landBlocker(branch: { dirty: string[]; changed: string[] }): string | undefined {
	const dirty = manualConflicts(branch.dirty);
	if (dirty.length) return `uncommitted changes, commit them first:\n  ${dirty.join("\n  ")}`;
	if (!branch.changed.length)
		return "the branch changes nothing against origin/main: merging it would close the issue with no work";
}

/** A CI run as `gh run list --json conclusion,url` prints it; the conclusion is empty while it runs. */
export interface CiRun {
	conclusion: string;
	url: string;
}

/**
 * Why CI keeps this commit from landing: its newest run (`gh` lists it first) has already failed. A land never waits
 * for CI, but `validate` reads this disk and CI a clone, so a failure there is one the gate cannot see (#2182).
 */
export function ciBlocker([newest]: CiRun[]): string | undefined {
	if (newest && ["failure", "timed_out", "startup_failure"].includes(newest.conclusion))
		return `CI failed on this commit: ${newest.url}\n  fix it and push; when the code was not the cause, gh run rerun --failed <run>`;
}

/** GitHub refusals a retry can clear: the base or the head moved while the merge was being asked. */
const RETRYABLE = /Base branch was modified|Head branch was modified/i;

export interface IdleOptions {
	/** The 1-minute load average; always 0 on Windows, where a land never waits. */
	load(): number;
	cores: number;
	sleep(ms: number): Promise<void>;
	log(line: string): void;
	/** Give up waiting after this long and run anyway. */
	maxMs?: number;
}

/**
 * Wait until the machine is free enough for `validate` to judge the code: tests with a wall clock fail under load for
 * no reason in the diff (three lands on 2026-12-21, #2147). Same threshold as the budgets of `test-run.ts`.
 */
export async function waitForIdle(o: IdleOptions): Promise<void> {
	const limit = o.cores * 0.75;
	const maxMs = o.maxMs ?? 15 * 60_000;
	if (o.load() <= limit) return;
	o.log(
		`load ${o.load().toFixed(1)} on ${o.cores} cores: waiting for ${limit} (at most ${maxMs / 60_000} min)`
	);
	for (let waited = 0; waited < maxMs; waited += 15_000) {
		await o.sleep(15_000);
		if (o.load() <= limit) return o.log(`load ${o.load().toFixed(1)}: starting`);
	}
	o.log(`still at load ${o.load().toFixed(1)}: starting anyway, a timing test may fail`);
}

export interface MergeSteps {
	/** `gh pr merge --squash --match-head-commit <gated head>`. */
	merge(): { ok: boolean; err: string };
	/** Fetch main; true when it is no longer an ancestor of the gated head. */
	mainMoved(): boolean;
	/** Rebase onto main, regenerate, run the gate and push: the next merge is of a validated tree again. */
	regate(): void;
	wait(): Promise<void>;
}

/**
 * Merge the head the gate validated, and only it. A retryable refusal waits; when main moved meanwhile the branch is
 * rebased and gated again before the next attempt, so the merged tree is always one `validate` passed (#1878). Any
 * other refusal (a failing required check, a conflict) stops at once with GitHub's words.
 */
export async function mergeGated(steps: MergeSteps, attempts = 4): Promise<void> {
	for (let attempt = 1; ; attempt++) {
		const r = steps.merge();
		if (r.ok) return;
		const why = r.err.trim();
		if (!RETRYABLE.test(why)) throw new Error(`merge refused: ${why}`);
		if (attempt === attempts) throw new Error(`merge refused ${attempts} times: ${why}`);
		await steps.wait();
		if (steps.mainMoved()) steps.regate();
	}
}
