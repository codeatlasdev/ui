// ─── codeatlas-ui audit compare: two runs side by side, per rule and per scene ──────────────────────────────
// After an upgrade, a run against the old build and one against the new tell the regressions (a rule that now fires
// more) from the debt that was already there, without matching findings element by element like `--baseline`.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { AuditFinding, AuditReport } from "./types.ts";

export const COMPARE_USAGE =
	"usage: codeatlas-ui audit compare <a/report.json> <b/report.json> [--json]";

export interface CountRow {
	a: number;
	b: number;
	/** `b - a`: above 0 the thing got worse. */
	delta: number;
}

export interface ReportComparison {
	/** Every rule seen in either run, the ones that got worse first (largest increase first), then by name. */
	rules: (CountRow & { rule: string })[];
	/** The same per scene: the route (and state), the viewport width and the scheme. */
	scenes: (CountRow & { scene: string })[];
	/** A rule fires more in B than in A. */
	regressed: boolean;
}

const sceneOf = (f: AuditFinding) =>
	`${f.route}${f.state ? `#${f.state}` : ""} ${f.viewport.width} ${f.scheme}`;

function count<K extends string>(
	a: AuditFinding[],
	b: AuditFinding[],
	keyOf: (f: AuditFinding) => string,
	name: K
): (CountRow & Record<K, string>)[] {
	const rows = new Map<string, CountRow>();
	const row = (key: string) => {
		let r = rows.get(key);
		if (!r) rows.set(key, (r = { a: 0, b: 0, delta: 0 }));
		return r;
	};
	for (const f of a) row(keyOf(f)).a++;
	for (const f of b) row(keyOf(f)).b++;
	return [...rows]
		.map(
			([key, r]) =>
				({ [name]: key, a: r.a, b: r.b, delta: r.b - r.a }) as CountRow & Record<K, string>
		)
		.sort((x, y) => y.delta - x.delta || x[name].localeCompare(y[name]));
}

/** How the findings of `b` compare with those of `a`, per rule and per scene. */
export function compareReports(a: AuditReport, b: AuditReport): ReportComparison {
	const rules = count(a.findings, b.findings, (f) => f.rule, "rule");
	return {
		rules,
		scenes: count(a.findings, b.findings, sceneOf, "scene"),
		regressed: rules.some((r) => r.delta > 0),
	};
}

/** A report from a `report.json` or the run directory that holds one. */
function readReport(path: string): AuditReport {
	const file = existsSync(path) && statSync(path).isDirectory() ? join(path, "report.json") : path;
	if (!existsSync(file))
		throw new Error(`no report at ${file}: pass a report.json or the --out directory of a run`);
	const data = JSON.parse(readFileSync(file, "utf8")) as Partial<AuditReport>;
	if (!Array.isArray(data.findings)) throw new Error(`${file} is not an audit report.json`);
	return data as AuditReport;
}

type Row = CountRow & { name: string };

const table = (title: string, label: string, rows: Row[]) => {
	const width = Math.max(label.length, ...rows.map((r) => r.name.length));
	const sign = (d: number) => (d > 0 ? `+${d}` : String(d));
	const cells = (name: string, a: string, b: string, delta: string) =>
		`  ${name.padEnd(width)}  ${a.padStart(5)}  ${b.padStart(5)}  ${delta.padStart(6)}`;
	return [
		title,
		cells(label, "A", "B", "delta"),
		...rows.map((r) => cells(r.name, String(r.a), String(r.b), sign(r.delta))),
	];
};

/** The comparison as text: rules, then scenes, then one line that names the rules that got worse. */
export function formatComparison(c: ReportComparison): string {
	const worse = c.rules.filter((r) => r.delta > 0).map((r) => r.rule);
	return [
		...table(
			"Rules",
			"rule",
			c.rules.map((r) => ({ ...r, name: r.rule }))
		),
		"",
		...table(
			"Scenes",
			"scene",
			c.scenes.map((r) => ({ ...r, name: r.scene }))
		),
		"",
		worse.length
			? `${worse.length} rule(s) fire more in B: ${worse.join(", ")}.`
			: "No rule fires more in B.",
	].join("\n");
}

export interface CompareIO {
	stdout?: (text: string) => void;
	stderr?: (text: string) => void;
}

/** `codeatlas-ui audit compare <a> <b> [--json]`: 0 when no rule fires more in B, 2 when one does, 1 on bad input. */
export async function runAuditCompare(args: string[], io: CompareIO = {}): Promise<number> {
	const stdout = io.stdout ?? ((t: string) => process.stdout.write(`${t}\n`));
	const stderr = io.stderr ?? ((t: string) => process.stderr.write(`${t}\n`));
	const json = args.includes("--json");
	const paths = args.filter((x) => x !== "--json");
	if (paths.length !== 2) {
		stderr(`audit: ${COMPARE_USAGE}`);
		return 1;
	}
	let comparison: ReportComparison;
	try {
		comparison = compareReports(readReport(paths[0] as string), readReport(paths[1] as string));
	} catch (e) {
		stderr(`audit compare: ${e instanceof Error ? e.message : String(e)}`);
		return 1;
	}
	stdout(json ? JSON.stringify(comparison, null, 2) : formatComparison(comparison));
	return comparison.regressed ? 2 : 0;
}
