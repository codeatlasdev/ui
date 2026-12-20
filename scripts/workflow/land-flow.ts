/** Decisions of scripts/workflow/issue-land.ts, without git or gh (tests: tooling/issue-workflow.test.ts). */
import { isGenerated } from "../lib/generated-paths.ts";

/** Conflicted paths a land may not resolve itself: every one that is not generated (generated ones are rebuilt). */
export const manualConflicts = (paths: string[]): string[] => paths.filter((p) => !isGenerated(p));

/** GitHub refusals a retry can clear: the base or the head moved while the merge was being asked. */
const RETRYABLE = /Base branch was modified|Head branch was modified/i;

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
