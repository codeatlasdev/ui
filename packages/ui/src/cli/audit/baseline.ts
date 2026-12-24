import { existsSync, readFileSync } from "node:fs";
import { writeInside } from "../paths.ts";
import { type AuditFinding, type AuditReport, AuditSetupError } from "./types.ts";

/**
 * A finding as the baseline keeps it. `element` says what it is on (`button "Save"`), so it is found again when a list
 * is added above it; `selector` is where it was, for one whose text changed (#2661). `visits` are the widths and
 * schemes that showed it.
 */
interface Entry {
	rule: string;
	route: string;
	element?: string;
	selector?: string;
	visits: string[];
}

export interface Baseline {
	version: 1 | 2;
	/** Every width and scheme that was measured, clean ones too. Version 1 did not keep them. */
	visits: string[];
	findings: Entry[];
}

const routeOf = (f: AuditFinding) => (f.state ? `${f.route}#${f.state}` : f.route);
const visitOf = (f: AuditFinding) => `${f.viewport.width} ${f.scheme}`;

/** The identity of a finding in SARIF: what is wrong, where, at which width and scheme. Nothing that moves (the measured value, the rect). */
export const fingerprint = (f: AuditFinding): string =>
	[f.rule, routeOf(f), f.element || f.selector || "", f.viewport.width, f.scheme].join("|");

/** From the surest match to the loosest: each takes one entry, so a copy added to the page is new. */
const MATCHES: ((e: Entry, f: AuditFinding) => boolean)[] = [
	(e, f) => e.element === f.element && e.selector === f.selector,
	(e, f) => !!e.element && e.element === f.element,
	(e, f) => !!e.selector && e.selector === f.selector,
];

/**
 * Sets `new` on each finding: false when the baseline holds it. A width or scheme the baseline never measured is
 * compared with what it saw at any other, so a new `--viewports` does not make old debt new.
 */
export function markNew(findings: AuditFinding[], base: Baseline): void {
	for (const visit of new Set(findings.map(visitOf))) {
		const measured = base.version === 1 || base.visits.includes(visit);
		const left = base.findings.filter((e) => !measured || e.visits.includes(visit));
		let open = findings.filter((f) => visitOf(f) === visit);
		for (const f of open) f.new = true;
		for (const match of MATCHES) {
			for (const f of open) {
				const at = left.findIndex(
					(e) => e.rule === f.rule && e.route === routeOf(f) && match(e, f)
				);
				if (at < 0) continue;
				left.splice(at, 1);
				f.new = false;
			}
			open = open.filter((f) => f.new);
		}
	}
}

/** The findings as entries: one for all the visits that showed it, two when one visit showed it twice. */
export function baselineOf(findings: readonly AuditFinding[], visits: string[]): Baseline {
	const entries: Entry[] = [];
	for (const f of findings) {
		const { rule, element, selector } = f;
		const route = routeOf(f);
		const visit = visitOf(f);
		const known = entries.find(
			(e) =>
				e.rule === rule &&
				e.route === route &&
				e.element === element &&
				e.selector === selector &&
				!e.visits.includes(visit)
		);
		if (known) known.visits.push(visit);
		else entries.push({ rule, route, element, selector, visits: [visit] });
	}
	const order = (e: Entry) => [e.route, e.rule, e.element, e.selector].join("|");
	return {
		version: 2,
		visits,
		findings: entries.sort((a, b) => order(a).localeCompare(order(b), "en")),
	};
}

/** A file written before 5.2 holds `rule|route|selector|width|scheme` lines: where each finding was, not what it was on. */
function fromKeys(keys: string[]): Baseline {
	const findings = keys.map((key): Entry => {
		const [rule, route, ...rest] = key.split("|");
		const visit = rest.splice(-2).join(" ");
		return { rule, route, selector: rest.join("|") || undefined, visits: [visit] };
	});
	return { version: 1, visits: [], findings };
}

/** The baseline of a file, or `null` when there is no file. A file that is not a baseline throws: it would mark everything new. */
export function readBaseline(file: string): Baseline | null {
	if (!existsSync(file)) return null;
	let data: Partial<Omit<Baseline, "version"> & { version: number; keys: unknown[] }>;
	try {
		data = JSON.parse(readFileSync(file, "utf8"));
	} catch {
		throw new AuditSetupError(`baseline ${file} is not JSON`);
	}
	if (data.version === 1 && data.keys?.every((k) => typeof k === "string"))
		return fromKeys(data.keys as string[]);
	if (data.version === 2 && Array.isArray(data.visits) && Array.isArray(data.findings))
		return data as Baseline;
	throw new AuditSetupError(
		`baseline ${file} is not a codeatlas-ui audit baseline (version 1 or 2)`
	);
}

/** Compares a finished run with the baseline of `file`, or writes the file when there was none and every route was judged. */
export function applyBaseline(
	report: AuditReport,
	file: string,
	base: Baseline | null,
	cwd = process.cwd()
): void {
	const { findings } = report;
	if (base) {
		markNew(findings, base);
		const fresh = findings.filter((f) => f.new).length;
		const outdated = base.version === 1 ? { outdated: true } : {};
		const existing = findings.length - fresh;
		report.baseline = { file, mode: "compared", existing, new: fresh, ...outdated };
	} else if (report.routes.every((r) => r.rendered && !r.incomplete)) {
		const visits = report.viewports.flatMap((w) => report.schemes.map((s) => `${w} ${s}`));
		if (report.reflow) visits.push(...report.schemes.map((s) => `${report.reflow} ${s}`));
		writeInside(cwd, file, `${JSON.stringify(baselineOf(findings, visits), null, "\t")}\n`);
		report.baseline = { file, mode: "written", existing: findings.length, new: 0 };
	} else report.baseline = { file, mode: "skipped", existing: 0, new: 0 };
}
