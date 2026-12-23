import { getRule } from "../../lib/rules/index.ts";
import { baselineKey } from "./baseline.ts";
import { label, stopped } from "./format.ts";
import type { AuditFinding, AuditReport } from "./types.ts";

const SARIF_SCHEMA = "https://json.schemastore.org/sarif-2.1.0.json";

/** SARIF 2.1.0: one result per finding, the registry's check / why / fix as the rule, `file:line` as the location when there is one. */
export function formatSarif(report: AuditReport, version: string): string {
	const rules = new Map<string, AuditFinding>();
	for (const f of report.findings) if (!rules.has(f.rule)) rules.set(f.rule, f);
	const level = (f: AuditFinding) => (f.severity === "error" ? "error" : "warning");
	const results = report.findings.map((f) => ({
		ruleId: f.rule,
		level: level(f),
		message: { text: `${f.measured}. Fix: ${f.fix}` },
		locations: [
			f.source
				? {
						physicalLocation: {
							artifactLocation: { uri: encodeURI(f.source.file) },
							region: { startLine: f.source.line, startColumn: f.source.column },
						},
					}
				: {
						logicalLocations: [
							{
								name: f.selector ?? "(page)",
								fullyQualifiedName: `${f.route} ${f.selector ?? "(page)"}`,
								kind: "element",
							},
						],
					},
		],
		partialFingerprints: { "codeatlasAuditKey/v1": baselineKey(f) },
		...(report.baseline ? { baselineState: f.new ? "new" : "unchanged" } : {}),
		properties: {
			route: f.route,
			...(f.state ? { state: f.state } : {}),
			scheme: f.scheme,
			viewport: f.viewport,
			...(f.selector ? { selector: f.selector } : {}),
			...(f.owner ? { owner: f.owner } : {}),
		},
	}));
	const failed = report.routes.filter((r) => stopped(r));
	const log = {
		$schema: SARIF_SCHEMA,
		version: "2.1.0",
		runs: [
			{
				tool: {
					driver: {
						name: "codeatlas-ui",
						version,
						informationUri: "https://ui.codeatlas.com.br/docs/getting-started/audit/",
						rules: [...rules.values()].map((f) => ({
							id: f.rule,
							name: getRule(f.rule)?.title ?? f.rule,
							shortDescription: { text: f.check },
							fullDescription: { text: f.why },
							help: { text: f.fix },
							defaultConfiguration: { level: level(f) },
						})),
					},
				},
				invocations: [
					{
						executionSuccessful: failed.length === 0,
						toolExecutionNotifications: [
							...failed.map((r) => ({
								level: "error",
								message: { text: `${label(r)}: ${stopped(r)}` },
							})),
							...report.routes.flatMap((r) =>
								r.notes.map((n) => ({ level: "note", message: { text: `${label(r)}: ${n}` } }))
							),
						],
					},
				],
				results,
			},
		],
	};
	return JSON.stringify(log, null, 2);
}
