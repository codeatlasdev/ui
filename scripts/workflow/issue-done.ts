import { $ } from "bun";
import { die } from "../lib/proc.ts";
import { removeWorktree, worktrees } from "./issue-lib.ts";

/** `bun run issue:done <n>`: after the PR merged or closed, remove the worktree, the branch and the label. */
export async function done(
	ROOT: string,
	n: string,
	LABEL: string,
	o: { dry?: boolean; report: (data: object, text: string) => void }
) {
	const wt = (await worktrees(ROOT)).find(
		(w) => w.branch && new RegExp(`^(fix|feat)/${n}-`).test(w.branch)
	);
	const path = wt?.path;
	const branch = wt?.branch;
	if (o.dry)
		return o.report(
			{ issue: n, branch, worktree: path },
			`#${n} would ${path ? `remove ${path} and ${branch}, and ` : ""}clear "${LABEL}"`
		);
	if (path && branch) {
		const state = (
			await $`gh pr list --head ${branch} --state all --json state -q .[0].state`.cwd(ROOT).text()
		).trim();
		if (state === "OPEN") die(`issue: PR for #${n} is still open: merge or close it first`);
		// Long node_modules paths on Windows (#103) and Bun's junctions (#133).
		await removeWorktree(ROOT, path).catch((e: Error) => die(`issue: ${path}: ${e.message}`));
		await $`git branch -D ${branch}`.cwd(ROOT).quiet().nothrow();
	}
	// `gh pr merge --delete-branch` may already have removed the worktree; the label still goes.
	// The issue is closed (merged) or back in the pool (PR closed): either way nobody is on it.
	await $`gh issue edit ${n} --remove-label ${LABEL}`.cwd(ROOT).quiet().nothrow();
	o.report(
		{ issue: n, branch, worktree: path },
		`#${n}: ${path ? `removed ${path} and ${branch}, ` : ""}cleared "${LABEL}"`
	);
}
