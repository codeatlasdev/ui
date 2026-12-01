import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { type AuditFinding, AuditSetupError } from "./types.ts";

/** The identity of a finding across runs: what is wrong, where, at which width and scheme. Nothing that moves (the measured value, the rect). */
export function baselineKey(f: AuditFinding): string {
	const route = f.state ? `${f.route}#${f.state}` : f.route;
	return [f.rule, route, f.selector ?? "", f.viewport.width, f.scheme].join("|");
}

/** Sets `new` on each finding: false when the baseline holds it. A key the baseline holds once covers one finding, not every repeat. */
export function markNew(findings: AuditFinding[], keys: readonly string[]): void {
	const left = new Map<string, number>();
	for (const k of keys) left.set(k, (left.get(k) ?? 0) + 1);
	for (const f of findings) {
		const k = baselineKey(f);
		const n = left.get(k) ?? 0;
		f.new = n === 0;
		if (n > 0) left.set(k, n - 1);
	}
}

interface BaselineFile {
	version: 1;
	keys: string[];
}

/** The keys of a baseline file, or `null` when there is no file. A file that is not a baseline throws: it would mark everything new. */
export function readBaseline(file: string): string[] | null {
	if (!existsSync(file)) return null;
	let data: Partial<BaselineFile>;
	try {
		data = JSON.parse(readFileSync(file, "utf8"));
	} catch {
		throw new AuditSetupError(`baseline ${file} is not JSON`);
	}
	if (
		data.version !== 1 ||
		!Array.isArray(data.keys) ||
		data.keys.some((k) => typeof k !== "string")
	)
		throw new AuditSetupError(`baseline ${file} is not a codeatlas-ui audit baseline (version 1)`);
	return data.keys;
}

export function writeBaseline(file: string, findings: readonly AuditFinding[]): void {
	const data: BaselineFile = { version: 1, keys: findings.map(baselineKey).sort() };
	writeFileSync(file, `${JSON.stringify(data, null, "\t")}\n`);
}
