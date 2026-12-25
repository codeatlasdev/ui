// What the page excuses with `data-ca-audit-ignore` (#2191): read after the detectors, reported once per route.
import type { IgnoredFinding } from "../../lib/testing/detectors/ignore.ts";
import type { AuditReport, IgnoredReport } from "./types.ts";

export type { IgnoredFinding };

/** In the page: the findings the detectors dropped. */
export function ignoredInPage(): IgnoredFinding[] {
	return (window as unknown as { __caIgnored?: IgnoredFinding[] }).__caIgnored ?? [];
}

/** The same exception at another width or scheme is one entry. */
export function addIgnored(to: IgnoredReport[], i: IgnoredFinding): void {
	const rule = i.rule ?? i.detector;
	if (to.some((x) => x.rule === rule && x.selector === i.selector)) return;
	to.push({
		rule,
		...(i.selector ? { selector: i.selector } : {}),
		measured: i.message,
		reason: i.reason,
	});
}

/** `lines` for an agent: a page that excuses without end must not push the findings out of the answer. */
export const capped = (lines: string[], most = 12): string[] => [
	...lines.slice(0, most).map((l) => (l.length > 300 ? `${l.slice(0, 300)}…` : l)),
	...(lines.length > most ? [`  … ${lines.length - most} more in the report file`] : []),
];

/** One line per exception, under a count: an exception nobody sees is a hidden defect. */
export function ignoredLines(report: AuditReport): string[] {
	const all = report.routes.flatMap((r) =>
		(r.ignored ?? []).map((i) => ({ ...i, route: r.route }))
	);
	if (!all.length) return [];
	return [
		`${all.length} excused in the markup (data-ca-audit-ignore):`,
		...all.map((i) => `  ${i.route}  ${i.rule}  ${i.selector ?? "(page)"}: ${i.reason}`),
	];
}
