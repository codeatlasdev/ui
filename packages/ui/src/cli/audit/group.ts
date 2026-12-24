import type { AuditFinding, Engine } from "./types.ts";

/** Where a finding is: `file:line` in a dev build, else the selector. */
export const where = (f: AuditFinding) =>
	f.source ? `${f.source.file}:${f.source.line}` : (f.selector ?? "(page)");

/** The same defect on one or many elements, seen at several widths and schemes, as one entry. */
export interface FindingGroup {
	first: AuditFinding;
	/** `390 light`, `390 dark`, ... in the order they were found. */
	seen: string[];
	/** Where each element it was found on is, once. */
	elements: string[];
	/** The engines it was found in, when the run was not Chromium alone. */
	browsers: Engine[];
	new: boolean;
}

interface Sets {
	seen: Set<string>;
	elements: Set<string>;
	browsers: Set<Engine>;
}

/** The measured message without what differs from row to row: quoted words, selectors and numbers. */
const shape = (measured: string) =>
	measured.replace(/"[^"]*"|`[^`]*`|(?<!\S)\S+:nth-\S+( > \S+)*|\d+([.,]\d+)*/g, "#");

/**
 * Groups the findings of one route by rule, state, source line and the shape of the message, so one defect on every
 * row, at eight widths and schemes, is one entry (#2660).
 */
export function groupFindings(findings: readonly AuditFinding[]): FindingGroup[] {
	const groups = new Map<string, Omit<FindingGroup, "seen" | "elements" | "browsers"> & Sets>();
	for (const f of findings) {
		const key = [
			f.rule,
			f.severity,
			f.state ?? "",
			f.source?.file ?? "",
			f.source?.line ?? "",
			shape(f.measured),
		].join("|");
		let g = groups.get(key);
		if (!g)
			groups.set(
				key,
				(g = { first: f, seen: new Set(), elements: new Set(), browsers: new Set(), new: false })
			);
		for (const b of f.browsers ?? []) g.browsers.add(b);
		g.seen.add(`${f.viewport.width} ${f.scheme}`);
		g.elements.add(f.selector ?? where(f));
		g.new ||= f.new === true;
	}
	const rank = { error: 0, warn: 1 };
	return [...groups.values()]
		.map((g) => ({
			...g,
			seen: [...g.seen],
			elements: [...g.elements],
			browsers: [...g.browsers].sort(),
		}))
		.sort(
			(a, b) =>
				rank[a.first.severity] - rank[b.first.severity] ||
				where(a.first).localeCompare(where(b.first)) ||
				a.first.rule.localeCompare(b.first.rule)
		);
}

/** `  in webkit`, for a finding of a run that names its engines. */
export const engines = ({ browsers }: FindingGroup) =>
	browsers.length ? `  in ${browsers.join(", ")}` : "";

/** `488 elements, first at …, e.g. …`, for a defect on more than one. */
export const many = ({ elements }: FindingGroup) =>
	elements.length > 1
		? `${elements.length} elements, first at ${elements[0]}, e.g. ${elements.slice(1, 3).join(", ")}`
		: null;
