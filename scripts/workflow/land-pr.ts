/** What a land reads of one issue: its worktree, its PR, what the PR closes and includes. */
import { issue } from "./issue-gh.ts";
import { worktrees } from "./issue-lib.ts";
import { must } from "./land-gh.ts";
import { includedPrs } from "./land-queue.ts";

export interface LandPr {
	issue: string;
	worktree: string;
	branch: string;
	pr: string;
	/** Every issue the merge closes, this one included. */
	closes: string[];
	/** Open PRs the body says it includes: closed after the merge. */
	includes: string[];
}

export async function landPr(root: string, n: string): Promise<LandPr> {
	const tree = (await worktrees(root)).find((w) =>
		new RegExp(`^(fix|feat)/${n}-`).test(w.branch ?? "")
	);
	if (!tree?.branch) {
		const state = (await issue(root, n)).state.toLowerCase();
		throw new Error(`no worktree for #${n} (${state}): bun run issue:start ${n}`);
	}
	const list = [
		"pr",
		"list",
		"--head",
		tree.branch,
		"--json",
		"number,body,closingIssuesReferences",
	];
	const [pr] = JSON.parse(must("gh", list, tree.path)) as {
		number: number;
		body: string;
		closingIssuesReferences: { number: number }[];
	}[];
	if (!pr) throw new Error(`no open PR for ${tree.branch}`);
	return {
		issue: n,
		worktree: tree.path,
		branch: tree.branch,
		pr: String(pr.number),
		closes: [...new Set([n, ...pr.closingIssuesReferences.map((i) => String(i.number))])],
		includes: includedPrs(pr.body, String(pr.number)),
	};
}
