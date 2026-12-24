// The end of a run: its findings in order, and what it leaves on disk.
import { join } from "node:path";
import { writeInside } from "../paths.ts";
import { applyBaseline, type readBaseline } from "./baseline.ts";
import type { AuditFinding, AuditReport, RouteReport } from "./types.ts";

const RANK = { error: 0, warn: 1 };

/** Every finding of the run, errors first. */
export const byRank = (routes: readonly RouteReport[]): AuditFinding[] =>
	routes.flatMap((r) => r.findings).sort((a, b) => RANK[a.severity] - RANK[b.severity]);

/** Compares with the baseline (or writes it), then writes `report.json`: never through a link out of the project. */
export function writeReport(
	report: AuditReport,
	cwd: string,
	baselineFile: string | undefined,
	baseline: ReturnType<typeof readBaseline>
): AuditReport {
	if (baselineFile) applyBaseline(report, baselineFile, baseline, cwd);
	writeInside(cwd, join(report.out, "report.json"), JSON.stringify(report, null, 2));
	return report;
}
