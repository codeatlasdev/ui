/** A row of PRs: each is rebased on the one before, and the first red one stops the row. */

export interface QueueSteps {
	/** Rebase on main (`previous`: the head landed before), regenerate, gate, push. */
	prepare(issue: string, previous?: string): Promise<void>;
	/** Squash-merge and clean up: the branch head that was merged and the commit on main. */
	merge(issue: string): Promise<{ head: string; sha: string }>;
	/** Waits for main's CI on `sha`: the URL of the run when it is red. */
	ci(sha: string): Promise<string | undefined>;
}

export interface QueueResult {
	landed: string[];
	failed?: { issue: string; why: string; next: string };
}

const again = (issues: string[]) => `bun run issue:land ${issues.join(" ")}`;

/** The next PR is prepared while main's CI runs on the last merge; it merges only when that CI is green. */
export async function runQueue(issues: string[], steps: QueueSteps): Promise<QueueResult> {
	const landed: string[] = [];
	let ci: Promise<string | undefined> | undefined;
	let previous: string | undefined;
	const red = async () => {
		const url = await ci;
		if (url) throw new Error(`main's CI is red after #${landed.at(-1)}: ${url}`);
	};
	for (const [i, issue] of issues.entries()) {
		try {
			await steps.prepare(issue, previous);
			await red();
			const { head, sha } = await steps.merge(issue);
			landed.push(issue);
			previous = head;
			ci = steps.ci(sha);
		} catch (e) {
			const next = again(issues.slice(i));
			return { landed, failed: { issue, why: (e as Error).message, next } };
		}
	}
	try {
		await red();
	} catch (e) {
		const next = "gh run list --workflow ci.yml --branch main";
		return { landed, failed: { issue: issues.at(-1) as string, why: (e as Error).message, next } };
	}
	return { landed };
}

/** The PRs a batch body says it includes (`Includes #12, #13`), without its own number. */
export const includedPrs = (body: string, own: string): string[] => [
	...new Set(
		[...body.matchAll(/^Includes:? +((?:#\d+[, ]*)+)/gim)]
			.flatMap((m) => m[1].match(/\d+/g) ?? [])
			.filter((n) => n !== own)
	),
];
