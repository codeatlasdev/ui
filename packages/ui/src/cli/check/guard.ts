import { rules as registry } from "../../lib/rules/all.ts";
import { findingFrom } from "../../lib/rules/index.ts";
import { type GuardOptions, guardSource } from "../ui-guard.ts";
import type { CheckFinding } from "./types.ts";

/** The registry rule behind a guard rule (`guard/hex` is `literal-color`). */
const GUARD_RULE = new Map(
	registry.flatMap((r) => (r.lint?.startsWith("guard/") ? [[r.lint, r] as const] : []))
);

/**
 * The `ui-guard` findings of the file as registry findings, under the registry id of their rule. A `global-ca` on
 * the line of a part override is dropped: `own` already reports that selector.
 */
export function guardFindings(
	file: string,
	src: string,
	options: GuardOptions,
	own: CheckFinding[]
): CheckFinding[] {
	const overridden = new Set(
		own.filter((f) => f.rule === "part-override").map((f) => f.source.line)
	);
	const out: CheckFinding[] = [];
	for (const v of guardSource(file, src, options)) {
		if (v.allowed) continue;
		if (v.rule === "global-ca" && overridden.has(v.line)) continue;
		const rule = GUARD_RULE.get(`guard/${v.rule}`);
		if (!rule) continue;
		const line = src.split("\n")[v.line - 1] ?? "";
		const column = v.column ?? line.length - line.trimStart().length + 1;
		out.push({ ...findingFrom(rule, v.message), source: { file, line: v.line, column } });
	}
	return out;
}
