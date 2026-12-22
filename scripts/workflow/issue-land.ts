#!/usr/bin/env bun
// Land an issue PR: rebase its worktree on origin/main, regenerate generated files, run the local gate (validate),
// push and squash-merge exactly the validated head (#859, #1878), then clean up. One land at a time. TypeScript, not
// `sh`, so a maintainer lands the same way on Windows, macOS and Linux (#1324).
import { availableParallelism, loadavg } from "node:os";
import { cli } from "../lib/cli.ts";
import { isGenerated } from "../lib/generated-paths.ts";
import { die, run } from "../lib/proc.ts";
import { ciRuns } from "./issue-gh.ts";
import { issueArg, mainCheckout } from "./issue-lib.ts";
import { ciBlocker, landBlocker, manualConflicts, mergeGated, waitForIdle } from "./land-flow.ts";
import { holdLock } from "./lock.ts";

// The main checkout, also when this copy of the script lives in a worktree: the cleanup must not run inside the
// worktree it removes (#1326).
const ROOT = mainCheckout(import.meta.dir);
const { args } = cli({
	usage:
		"usage: bun run issue:land <issue>   rebase on main, validate, push, squash-merge, remove the worktree",
	args: [1, 1],
});
const N = issueArg("issue:land", args[0]);
// Two lands at once rebase onto a main the other is about to move, and race each other's validate (#1878).
try {
	holdLock(ROOT, "issue-land");
} catch (e) {
	die(`issue:land: ${(e as Error).message}`);
}
// The worktree of this issue: the one whose branch is fix/<n>-… or feat/<n>-….
let WT = "";
let path = "";
for (const line of run("git", ["worktree", "list", "--porcelain"], { cwd: ROOT }).out.split("\n")) {
	if (line.startsWith("worktree ")) path = line.slice(9);
	if (new RegExp(`^branch refs/heads/(fix|feat)/${N}-`).test(line)) WT = path;
}
if (!WT) die(`no worktree for #${N}`);
const git = (...args: string[]) => run("git", args, { cwd: WT });
const lines = (s: string) => s.split("\n").filter(Boolean);
// `git status --porcelain` paths start at column 3 (a rename prints "old -> new": the new path is what exists).
const statusPaths = (...flags: string[]) =>
	lines(git("status", "--porcelain", ...flags).out).map(
		(l) => l.slice(3).split(" -> ").at(-1) as string
	);

const BRANCH = git("rev-parse", "--abbrev-ref", "HEAD").out;
const PR = run("gh", ["pr", "list", "--head", BRANCH, "--json", "number", "-q", ".[0].number"], {
	cwd: WT,
}).out;
if (!PR) die(`no PR for ${BRANCH}`);
console.log(`== #${N}  PR #${PR}  ${BRANCH}`);

git("fetch", "-q", "origin", "main");
const blocker =
	landBlocker({
		dirty: statusPaths("--untracked-files=no"),
		changed: lines(git("diff", "--name-only", "origin/main...HEAD").out),
	}) ?? ciBlocker(ciRuns(WT));
if (blocker) die(`#${N}: ${blocker}\n  in ${WT}`);

/** Rebase on the latest main, rebuild generated files, run `validate` and push: HEAD is then a validated tree. */
function gate() {
	git("fetch", "-q", "origin", "main");
	// Leftovers from an earlier attempt: generated files are rebuilt below, anything else stops here.
	for (const f of statusPaths("--untracked-files=no")) if (isGenerated(f)) git("checkout", "--", f);
	if (statusPaths("--untracked-files=no").length)
		die(`uncommitted changes in ${WT}\n${git("status", "--short").out}`);

	if (!run("git", ["rebase", "-q", "origin/main"], { cwd: WT, check: false }).ok) {
		const conflicted = lines(git("diff", "--name-only", "--diff-filter=U").out);
		const manual = manualConflicts(conflicted);
		if (manual.length) {
			git("rebase", "--abort");
			die(
				`manual conflicts with main, rebase aborted in ${WT}:\n  ${manual.join("\n  ")}\nresolve them there (git rebase origin/main), then rerun`
			);
		}
		// Generated files only: keep any side (in a rebase --theirs is the PR's commit, --ours is main; --ours when the
		// PR deleted the file), the manifest step below rebuilds them from the merged sources.
		for (const f of conflicted) {
			if (!run("git", ["checkout", "--theirs", "--", f], { cwd: WT, check: false }).ok)
				git("checkout", "--ours", "--", f);
			git("add", "--", f);
		}
		run("git", ["rebase", "--continue"], { cwd: WT, env: { GIT_EDITOR: "true" } });
	}

	// A rebase can change bun.lock: plain install (not frozen).
	run("bun", ["install"], { cwd: WT });
	// Only generated files: never sweep stray worktree files into the commit. Untracked ones count: a new demo makes
	// the manifest create its site/public/api/v1 files for the first time (#589).
	run("bun", ["run", "--cwd", "packages/ui", "manifest", "--", "--skill"], { cwd: WT });
	for (const f of statusPaths("--untracked-files=all")) if (isGenerated(f)) git("add", "--", f);
	if (!run("git", ["diff", "--cached", "--quiet"], { cwd: WT, check: false }).ok)
		git("commit", "-qm", "chore: regenerate lockfile and manifest after rebase");
	if (statusPaths("--untracked-files=no").length)
		die(`uncommitted changes in ${WT}\n${git("status", "--short").out}`);

	// `validate` only (it marks the tree, so the pre-push hook skips it). 5.x runs no browser test (#1769).
	run("bun", ["run", "validate"], { cwd: WT, inherit: true });
	git("push", "-q", "--force-with-lease");
}

await waitForIdle({
	load: () => loadavg()[0],
	cores: availableParallelism(),
	sleep: (ms) => Bun.sleep(ms),
	log: (line) => console.log(`#${N}: ${line}`),
});
gate();
run("gh", ["pr", "ready", PR], { cwd: WT, check: false });
// No --delete-branch: gh would switch this worktree to main (checked out in ROOT) and delete the local branch
// (checked out here), failing after the merge (#103). `issue.ts done` removes both.
// GitHub can answer "Base branch was modified" for a few seconds after the push, and main can really have moved
// (#881): `mergeGated` retries, gating again first when main moved, and stops on any other refusal.
await mergeGated({
	merge: () => {
		const err = ciBlocker(ciRuns(WT));
		if (err) return { ok: false, err };
		return run(
			"gh",
			["pr", "merge", PR, "--squash", "--match-head-commit", git("rev-parse", "HEAD").out],
			{ cwd: WT, check: false }
		);
	},
	mainMoved: () => {
		git("fetch", "-q", "origin", "main");
		return !run("git", ["merge-base", "--is-ancestor", "origin/main", "HEAD"], {
			cwd: WT,
			check: false,
		}).ok;
	},
	regate: gate,
	wait: () => Bun.sleep(10_000),
}).catch((e: Error) => die(`#${N}: ${e.message}`));
run("gh", ["api", "-X", "DELETE", `repos/{owner}/{repo}/git/refs/heads/${BRANCH}`], {
	cwd: WT,
	check: false,
});
run("git", ["fetch", "-q", "origin", "main"], { cwd: ROOT });
run("bun", ["scripts/workflow/issue.ts", "done", N], { cwd: ROOT, inherit: true });
console.log(`#${N} landed`);
