/** Squash-merge exactly the gated head, then everything the merge closes: issues, included PRs, worktrees. */
import { run } from "../lib/proc.ts";
import { ciRuns } from "./issue-gh.ts";
import { ciBlocker, mergeGated } from "./land-flow.ts";
import { gate } from "./land-gate.ts";
import { must, net } from "./land-gh.ts";
import type { LandPr } from "./land-pr.ts";

export async function merge(root: string, pr: LandPr): Promise<{ head: string; sha: string }> {
	const wt = pr.worktree;
	const state = () =>
		JSON.parse(must("gh", ["pr", "view", pr.pr, "--json", "state,mergeCommit"], wt)) as {
			state: string;
			mergeCommit: { oid: string } | null;
		};
	net("gh", ["pr", "ready", pr.pr], wt);
	// No --delete-branch: gh would switch this worktree to main (checked out in the root) and delete the local branch
	// (checked out here), failing after the merge (#103). `issue.ts done` removes both.
	await mergeGated({
		merge: () => {
			const err = ciBlocker(ciRuns(wt));
			if (err) return { ok: false, err };
			const head = must("git", ["rev-parse", "HEAD"], wt);
			const r = run("gh", ["pr", "merge", pr.pr, "--squash", "--match-head-commit", head], {
				cwd: wt,
				check: false,
			});
			// A network fault after GitHub merged answers like a failure.
			return r.ok || state().state === "MERGED" ? { ok: true, err: "" } : r;
		},
		mainMoved: () => {
			must("git", ["fetch", "-q", "origin", "main"], wt);
			return !run("git", ["merge-base", "--is-ancestor", "origin/main", "HEAD"], {
				cwd: wt,
				check: false,
			}).ok;
		},
		regate: () => gate(pr.issue, wt),
		wait: () => Bun.sleep(10_000),
	});
	const head = must("git", ["rev-parse", "HEAD"], wt);
	const sha = state().mergeCommit?.oid ?? "";
	cleanUp(root, pr, sha);
	return { head, sha };
}

/** The merge is done: nothing here stops the row, a step that fails is named with what to run. */
function cleanUp(root: string, pr: LandPr, sha: string): void {
	const soft = (cmd: string, args: string[]) => {
		const r = net(cmd, args, root);
		// "does not exist": GitHub deleted the merged branch between the question and this.
		if (!r.ok && !r.err.includes("Reference does not exist"))
			console.error(`#${pr.issue}: run by hand: ${cmd} ${args.join(" ")}\n${r.err.trim()}`);
	};
	// GitHub deletes the branch of a merged PR itself when the repository is set so: then there is nothing left to do.
	if (net("git", ["ls-remote", "--heads", "origin", pr.branch], root).out)
		soft("gh", ["api", "-X", "DELETE", `repos/{owner}/{repo}/git/refs/heads/${pr.branch}`]);
	soft("git", ["fetch", "-q", "origin", "main"]);
	const note = `Landed in #${pr.pr} (${sha.slice(0, 9)}).`;
	for (const other of pr.includes)
		soft("gh", ["pr", "close", other, "--comment", `Included in #${pr.pr}. ${note}`]);
	for (const n of pr.closes) {
		soft("gh", ["issue", "comment", n, "--body", note]);
		const open = net("gh", ["issue", "view", n, "--json", "state", "-q", ".state"], root);
		if (open.out === "OPEN") soft("gh", ["issue", "close", n, "--reason", "completed"]);
		soft("bun", ["scripts/workflow/issue.ts", "done", n]);
	}
}
