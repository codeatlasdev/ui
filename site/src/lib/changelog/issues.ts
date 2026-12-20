// The issues a release closed (`site/src/data/changelog-issues/<version>.json`, written by site/scripts/changelog-issues.ts
// from GitHub). Pure TypeScript: the script, the page and the unit tests load it.

export type IssueKind = "bug" | "feature" | "docs";

/** Groups an issue is filed under on the page, in display order, from its labels. */
export const ISSUE_GROUPS = [
	{ id: "a11y", label: "Accessibility" },
	{ id: "forms", label: "Forms and inputs" },
	{ id: "theme", label: "Theme, tokens and contrast" },
	{ id: "motion", label: "Motion" },
	{ id: "perf", label: "Performance and first paint" },
	{ id: "seo", label: "SEO and Astro" },
	{ id: "cli", label: "CLI, lint and agents" },
	{ id: "components", label: "Components and kit" },
	{ id: "docs", label: "Docs and recipes" },
	{ id: "tooling", label: "Tests, CI and tooling" },
	{ id: "other", label: "Everything else" },
] as const;
export type IssueGroup = (typeof ISSUE_GROUPS)[number]["id"];

/** The first label that names a group wins, in this order: a label that is more specific than "components". */
const BY_LABEL: [string, IssueGroup][] = [
	["area:a11y", "a11y"],
	["area:forms", "forms"],
	["area:theme", "theme"],
	["area:motion", "motion"],
	["area:perf", "perf"],
	["area:seo", "seo"],
	["area:cli", "cli"],
	["area:components", "components"],
	["area:docs", "docs"],
	["documentation", "docs"],
	["area:tests", "tooling"],
	["tests", "tooling"],
	["track:dx", "tooling"],
	["track:kit", "components"],
	["track:core-gap", "components"],
	["track:core-bug", "components"],
	["track:core-contract", "components"],
];

export function groupOfIssue(labels: readonly string[]): IssueGroup {
	for (const [label, group] of BY_LABEL) if (labels.includes(label)) return group;
	return "other";
}

export interface ReleaseIssue {
	/** Issue number on GitHub. */
	n: number;
	/** Title as filed (some were filed in Portuguese). */
	title: string;
	kind: IssueKind;
	group: IssueGroup;
	/** ISO date it was closed. */
	closed: string;
}

export interface ReleaseIssues {
	version: string;
	/** Tag the range starts at, and the instant of its commit. */
	from: string;
	since: string;
	/** Last day the list was read. */
	until: string;
	issues: ReleaseIssue[];
}

/** Monday (UTC) of the week a date falls in, as YYYY-MM-DD. */
export function weekOf(iso: string): string {
	const d = new Date(`${iso}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
	return d.toISOString().slice(0, 10);
}

/** Issues closed per week and kind, every week of the range present (a quiet week is a zero, not a gap). */
export function perWeek(
	issues: readonly ReleaseIssue[]
): { week: string; bug: number; feature: number; docs: number }[] {
	if (!issues.length) return [];
	const dates = issues.map((i) => i.closed).sort();
	const out: { week: string; bug: number; feature: number; docs: number }[] = [];
	const last = weekOf(dates[dates.length - 1] as string);
	for (let w = weekOf(dates[0] as string); w <= last;) {
		out.push({ week: w, bug: 0, feature: 0, docs: 0 });
		const d = new Date(`${w}T00:00:00Z`);
		d.setUTCDate(d.getUTCDate() + 7);
		w = d.toISOString().slice(0, 10);
	}
	for (const i of issues) {
		const row = out.find((r) => r.week === weekOf(i.closed));
		if (row) row[i.kind]++;
	}
	return out;
}

/** The issues of each group, groups in display order, empty groups left out. */
export function byGroup(issues: readonly ReleaseIssue[]) {
	return ISSUE_GROUPS.map((g) => ({ ...g, issues: issues.filter((i) => i.group === g.id) })).filter(
		(g) => g.issues.length > 0
	);
}
