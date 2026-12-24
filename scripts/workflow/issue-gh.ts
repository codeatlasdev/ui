/** GitHub reads of the issue commands (scripts/workflow/issue.ts, issue-triage.ts), through an authenticated `gh`. */
import { $ } from "bun";
import { run } from "../lib/proc.ts";
import { ownPr, type PrRef } from "./issue-lib.ts";
import type { CiRun } from "./land-flow.ts";

export interface Issue {
	number: number;
	title: string;
	state: string;
	labels: { name: string }[];
	assignees: { login: string }[];
}

const PR_FIELDS = "number,url,state,headRefName,headRepositoryOwner,author";

/** Issue `n`; throws when it does not exist. */
export async function issue(root: string, n: string): Promise<Issue> {
	const raw = await $`gh issue view ${n} --json number,title,state,labels,assignees`
		.cwd(root)
		.quiet()
		.nothrow();
	if (raw.exitCode !== 0) throw new Error(`issue #${n} not found`);
	return JSON.parse(raw.stdout.toString());
}

/** Our PR for the branch: a fork can open a PR from a branch with the same name. */
export async function prFor(root: string, branch: string, owner?: string): Promise<string> {
	const raw = await $`gh pr list --head ${branch} --state all --json ${PR_FIELDS}`
		.cwd(root)
		.quiet()
		.nothrow();
	const prs: PrRef[] = raw.exitCode === 0 ? JSON.parse(raw.stdout.toString() || "[]") : [];
	return ownPr(prs, branch, owner)?.url ?? "";
}

/** PRs that close the issue (from anyone, forks included), as GitHub links them. */
export async function linkedPrs(root: string, n: string): Promise<PrRef[]> {
	const raw =
		await $`gh issue view ${n} --json closedByPullRequestsReferences -q ${".closedByPullRequestsReferences[].number"}`
			.cwd(root)
			.quiet()
			.nothrow();
	const numbers = raw.stdout.toString().split(/\s+/).filter(Boolean);
	const out: PrRef[] = [];
	for (const pr of numbers)
		out.push(JSON.parse(await $`gh pr view ${pr} --json ${PR_FIELDS}`.cwd(root).quiet().text()));
	return out;
}

/** The CI runs of the commit checked out in `cwd`, newest first; none when CI has not started on it. */
export function ciRuns(cwd: string): CiRun[] {
	const head = run("git", ["rev-parse", "HEAD"], { cwd }).out;
	const query = [
		"run",
		"list",
		"--workflow",
		"ci.yml",
		"--commit",
		head,
		"--json",
		"conclusion,url",
	];
	return JSON.parse(run("gh", query, { cwd }).out);
}
