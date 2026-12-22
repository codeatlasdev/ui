import { ignoredLines } from "./ignored.ts";
import type { AuditFinding, AuditReport, RouteReport } from "./types.ts";

/** What stopped the audit of a route, in words: it did not render, or it rendered and could not be judged. */
export const stopped = (r: RouteReport) =>
	r.rendered
		? r.incomplete === undefined
			? null
			: `could not be audited: ${r.incomplete}`
		: `could not render: ${r.reason ?? "unknown"}`;

/** 0 clean, 2 findings, 1 a route did not render or could not be audited (the audit is incomplete, whatever else it found). Against a baseline only the new findings count. */
export function exitCodeOf(report: AuditReport): 0 | 1 | 2 {
	if (report.routes.some((r) => stopped(r))) return 1;
	return report.findings.some((f) => (report.baseline ? f.new === true : true)) ? 2 : 0;
}

/** Where a finding is: `file:line` in a dev build, else the selector. */
const where = (f: AuditFinding) =>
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

export const label = (r: { route: string; state?: string }) =>
	r.state ? `${r.route} [${r.state}]` : r.route;

function summary(report: AuditReport): string {
	const errors = report.findings.filter((f) => f.severity === "error").length;
	const warns = report.findings.length - errors;
	const unrendered = report.routes.filter((r) => !r.rendered).length;
	const unaudited = report.routes.filter((r) => r.rendered && r.incomplete !== undefined).length;
	const parts = [
		`${report.findings.length} finding${report.findings.length === 1 ? "" : "s"} (${errors} error${errors === 1 ? "" : "s"}, ${warns} warning${warns === 1 ? "" : "s"})`,
		`${report.routes.length} route${report.routes.length === 1 ? "" : "s"}`,
	];
	if (unrendered) parts.push(`${unrendered} could not render`);
	if (unaudited) parts.push(`${unaudited} could not be audited`);
	if (report.baseline?.mode === "compared")
		parts.push(`${report.baseline.new} new, ${report.baseline.existing} in the baseline`);
	if (report.baseline?.mode === "written")
		parts.push(`baseline written to ${report.baseline.file}`);
	if (report.baseline?.mode === "skipped")
		parts.push(`baseline not written: a route did not render or could not be audited`);
	return parts.join(", ");
}

/** Plain text for a terminal: by route, then by file; `✓ pass` for a clean route. */
export function formatText(report: AuditReport): string {
	const lines: string[] = [];
	for (const r of report.routes) {
		const why = stopped(r);
		if (why) {
			lines.push(`${label(r)}  ✗ ${why}`);
			continue;
		}
		if (r.findings.length === 0) {
			lines.push(`${label(r)}  ✓ pass`);
			continue;
		}
		lines.push(label(r));
		for (const g of groupFindings(r.findings)) {
			const f = g.first;
			lines.push(
				`  ${where(f)}  ${f.severity}  ${f.rule}  at ${g.seen.join(", ")}${g.new ? "  NEW" : ""}`
			);
			lines.push(`    ${f.measured}${f.source && f.selector ? ` (${f.selector})` : ""}`);
			lines.push(`    Fix: ${f.fix}`);
		}
		for (const n of r.notes) lines.push(`  note: ${n}`);
	}
	lines.push("", ...ignoredLines(report), summary(report));
	lines.push(`Screenshots and report.json: ${report.out}`);
	return lines.join("\n");
}

export const formatJson = (report: AuditReport): string => JSON.stringify(report, null, 2);

/**
 * The findings in action language for an agent: one block per defect (rule, where, measured, fix), errors first,
 * cut between blocks at `cap` characters with the count of what is left (it is in `report.json`).
 */
export function formatAction(report: AuditReport, cap: number): string {
	const head: string[] = [];
	for (const r of report.routes)
		if (stopped(r)) head.push(`${label(r)} ${stopped(r)}. Nothing on it was judged.`);
	const blocks: string[] = [];
	for (const r of report.routes) {
		if (stopped(r)) continue;
		for (const g of groupFindings(r.findings)) {
			const f = g.first;
			blocks.push(
				[
					`[${f.severity}] ${f.rule}${g.new ? " (NEW)" : ""} on ${label(r)} at ${g.seen.join(", ")}`,
					`  Where: ${where(f)}${f.source && f.selector ? ` (${f.selector})` : ""}`,
					`  Found: ${f.measured}`,
					`  Fix: ${f.fix}`,
				].join("\n")
			);
		}
	}
	const clean = report.routes.filter((r) => !stopped(r) && r.findings.length === 0).map(label);
	const out = [...head, summary(report)];
	const excused = ignoredLines(report);
	if (excused.length) out.push(excused.join("\n"));
	if (clean.length) out.push(`✓ pass: ${clean.join(", ")}`);
	let used = out.join("\n").length;
	let shown = 0;
	for (const b of blocks) {
		if (used + b.length + 2 > cap) break;
		out.push(b);
		used += b.length + 2;
		shown++;
	}
	if (shown < blocks.length)
		out.push(
			`… ${blocks.length - shown} more finding${blocks.length - shown === 1 ? "" : "s"} in the report file.`
		);
	return out.join("\n\n");
}
