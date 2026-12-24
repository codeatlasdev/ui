/** What of a `bun audit --json` report fails the run: a high or critical one nobody accepted, or any whose date passed. */
export interface Accepted {
	/** `GHSA-…` */
	id: string;
	reason: string;
	/** `YYYY-MM-DD`, the last day it holds. */
	expires: string;
}

export interface Advisory {
	url: string;
	severity: string;
	title: string;
}

export interface Judged {
	id: string;
	name: string;
	severity: string;
	title: string;
	why: string;
}

export function judge(
	report: Record<string, readonly Advisory[]>,
	accepted: readonly Accepted[],
	today: string
): { failed: Judged[]; listed: Judged[] } {
	const failed: Judged[] = [];
	const listed: Judged[] = [];
	for (const [name, advisories] of Object.entries(report))
		for (const { url, severity, title } of advisories) {
			const id = url.slice(url.lastIndexOf("/") + 1);
			const ok = accepted.find((a) => a.id === id);
			const expired = ok !== undefined && ok.expires < today;
			const why = !ok ? "new" : expired ? `accepted until ${ok.expires}` : ok.reason;
			const serious = severity === "high" || severity === "critical";
			(expired || (serious && !ok) ? failed : listed).push({ id, name, severity, title, why });
		}
	return { failed, listed };
}
