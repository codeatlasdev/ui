/** The report of `bun run issue:triage`, and how it reads the issues: one GraphQL request per 100. */

export interface TriageIssue {
	number: number;
	title: string;
	body: string;
	labels: { nodes: { name: string }[] };
	comments: { nodes: { author: { login: string } | null; body: string }[] };
	closedByPullRequestsReferences: { nodes: { number: number; state: string }[] };
}

export interface Page {
	nodes: TriageIssue[];
	pageInfo: { hasNextPage: boolean; endCursor: string };
}

export const QUERY = `query($owner:String!,$repo:String!,$after:String){repository(owner:$owner,name:$repo){
issues(states:OPEN,first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{number title body
labels(first:20){nodes{name}} comments(last:60){nodes{author{login} body}}
closedByPullRequestsReferences(first:10,includeClosedPrs:true){nodes{number state}}}}}}`;

/** Every open issue, lowest number first. */
export async function fetchOpenIssues(
	page: (after?: string) => Promise<Page>
): Promise<TriageIssue[]> {
	const all: TriageIssue[] = [];
	let after: string | undefined;
	do {
		const { nodes, pageInfo } = await page(after);
		all.push(...nodes);
		after = pageInfo.hasNextPage ? pageInfo.endCursor : undefined;
	} while (after);
	return all.sort((a, b) => a.number - b.number);
}

/**
 * `log`: one record per commit on main, "<hash> <subject>\n<body>". A bare "(#n)" is usually the PR number, so only
 * closing keywords and the landing convention "subject (#issue) (#pr)" count.
 */
export function renderTriage(issues: TriageIssue[], log: string[], labels: string[]): string {
	let out = `# Open issues (${issues.length})\n\nLabels: ${labels.join(", ")}\n`;
	for (const is of issues) {
		const ref = new RegExp(
			`\\b(close[sd]?|fix(es|ed)?|resolve[sd]?)\\s+#${is.number}\\b|\\(#${is.number}\\) \\(#\\d+\\)$`,
			"im"
		);
		const commits = log.filter((c) => ref.test(c)).map((c) => c.split("\n")[0]);
		const prs = is.closedByPullRequestsReferences.nodes.map((p) => `#${p.number} ${p.state}`);
		out += `\n---\n## #${is.number} ${is.title}\nlabels: ${is.labels.nodes.map((l) => l.name).join(", ") || "none"}`;
		out += `\nlinked PRs: ${prs.join(", ") || "none"}\ncommits on main: ${commits.join(" | ") || "none"}\n\n${is.body}\n`;
		for (const c of is.comments.nodes)
			out += `\n> @${c.author?.login ?? "ghost"}: ${c.body.replace(/\n/g, "\n> ")}\n`;
	}
	return out;
}
