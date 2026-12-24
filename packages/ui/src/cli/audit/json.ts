import { groupFindings, where } from "./group.ts";
import type { AuditReport } from "./types.ts";

/** The report with every finding, and each defect once in `groups` with the count of its elements. */
export const formatJson = (report: AuditReport): string =>
	JSON.stringify(
		{
			...report,
			groups: report.routes.flatMap((r) =>
				groupFindings(r.findings).map((g) => ({
					route: r.route,
					...(r.state ? { state: r.state } : {}),
					rule: g.first.rule,
					severity: g.first.severity,
					count: g.elements.length,
					where: where(g.first),
					measured: g.first.measured,
				}))
			),
		},
		null,
		2
	);
