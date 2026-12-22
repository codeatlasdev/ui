import type { AuditFinding } from "./types.ts";

/** Where a finding is: `file:line` in a dev build, else the selector. */
export const where = (f: AuditFinding) =>
	f.source ? `${f.source.file}:${f.source.line}` : (f.selector ?? "(page)");

/** The same defect seen at several widths and schemes, as one line. */
export interface FindingGroup {
	first: AuditFinding;
	/** `390 light`, `390 dark`, ... in the order they were found. */
	seen: string[];
	new: boolean;
}

/** Groups the findings of one route by rule and element, so a defect found at eight widths and schemes is one entry. */
export function groupFindings(findings: readonly AuditFinding[]): FindingGroup[] {
	const groups = new Map<string, FindingGroup>();
	for (const f of findings) {
		const key = [
			f.rule,
			f.state ?? "",
			f.selector ?? "",
			f.source?.file ?? "",
			f.source?.line ?? "",
		].join("|");
		const g = groups.get(key) ?? { first: f, seen: [], new: false };
		g.seen.push(`${f.viewport.width} ${f.scheme}`);
		g.new ||= f.new === true;
		groups.set(key, g);
	}
	const rank = { error: 0, warn: 1 };
	return [...groups.values()].sort(
		(a, b) =>
			rank[a.first.severity] - rank[b.first.severity] ||
			where(a.first).localeCompare(where(b.first)) ||
			a.first.rule.localeCompare(b.first.rule)
	);
}
