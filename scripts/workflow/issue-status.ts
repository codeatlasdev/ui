/** `bun run issue:status`: the open issues, who is on each and where its worktree is. */
import { $ } from "bun";
import type { Issue } from "./issue-gh.ts";
import { worktrees } from "./issue-lib.ts";

export interface StatusRow {
	number: number;
	title: string;
	labels: string[];
	assignees: string[];
	inProgress: boolean;
	/** The local worktree of the issue, when this checkout has one. */
	worktree?: string;
}

/** One row per issue, lowest number first; `label` marks the ones someone is working on. */
export function statusRows(
	issues: Issue[],
	trees: { path: string; branch?: string }[],
	label: string
): StatusRow[] {
	return issues
		.map((is) => {
			const worktree = trees.find((w) =>
				new RegExp(`^(fix|feat)/${is.number}-`).test(w.branch ?? "")
			)?.path;
			return {
				number: is.number,
				title: is.title,
				labels: is.labels.map((l) => l.name).filter((l) => l !== label),
				assignees: is.assignees.map((a) => a.login),
				inProgress: is.labels.some((l) => l.name === label),
				...(worktree ? { worktree } : {}),
			};
		})
		.sort((a, b) => a.number - b.number);
}

/** One line per issue; a row someone is on says who. */
export const statusLine = (r: StatusRow): string => {
	const busy = r.inProgress
		? `[in progress ${r.assignees.map((a) => `@${a}`).join(" ")}]`.replace(" ]", "]")
		: "";
	return `#${String(r.number).padEnd(5)}${busy && `${busy} `}${r.title}${r.worktree ? `\n      ${r.worktree}` : ""}`;
};

export async function status(root: string, label: string, json: boolean): Promise<void> {
	const issues: Issue[] = JSON.parse(
		await $`gh issue list --state open --limit 200 --json number,title,state,labels,assignees`
			.cwd(root)
			.text()
	);
	const rows = statusRows(issues, await worktrees(root), label);
	console.log(json ? JSON.stringify(rows, null, "\t") : rows.map(statusLine).join("\n"));
}
