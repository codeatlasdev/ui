import { offHint } from "../rules-off.ts";
import type { CheckFinding, CheckResult } from "./types.ts";

export type CheckFormat = "text" | "json" | "agent";

export const CHECK_FORMATS: readonly CheckFormat[] = ["text", "json", "agent"];

const where = (f: CheckFinding) => `${f.source.file}:${f.source.line}:${f.source.column}`;

/** `file:line:column rule: what was found (fix)`: the line an editor or a person can jump from. */
export const findingLine = (f: CheckFinding) => `${where(f)} ${f.rule}: ${f.measured} (${f.fix})`;

/** Findings grouped by file (a blank line between files), then the files that could not be read; `✓ pass` when clean. */
export function textReport({ findings, errors }: CheckResult): string {
	if (!findings.length && !errors.length) return "✓ pass";
	const groups = new Map<string, string[]>();
	for (const f of findings)
		groups.set(f.source.file, [...(groups.get(f.source.file) ?? []), findingLine(f)]);
	const blocks = [...groups.values()].map((lines) => lines.join("\n"));
	if (errors.length)
		blocks.push(errors.map((e) => `${e.file}: could not check: ${e.message}`).join("\n"));
	const hint = offHint(findings.map((f) => f.rule));
	if (hint) blocks.push(hint);
	return blocks.join("\n\n");
}

/** The whole result as JSON: `{ files, findings, errors }`, each finding in the ADR 0004 `Finding` shape. */
export const jsonReport = (result: CheckResult) =>
	JSON.stringify({ ...result, hint: offHint(result.findings.map((f) => f.rule)) }, null, 2);

/**
 * What a model reads after it edited: the findings with the fix of each, and the rule of the loop (ADR 0004
 * §4): fix only what is named, then check again. Empty when there is nothing to say.
 */
export function agentReport(
	{ findings, errors }: CheckResult,
	command = "codeatlas-ui check --changed",
	note?: string
): string {
	if (!findings.length && !errors.length) return "";
	const files = new Set(findings.map((f) => f.source.file)).size;
	const head = findings.length
		? `codeatlas-ui check: ${findings.length} finding${findings.length === 1 ? "" : "s"} in ${files} file${files === 1 ? "" : "s"}.`
		: "codeatlas-ui check: a file could not be checked.";
	const lines = findings.map((f) => `- ${findingLine(f)}`);
	const hint = offHint(findings.map((f) => f.rule));
	const broken = errors.map((e) => `- ${e.file}: could not check: ${e.message}`);
	return [
		head,
		...(note ? [note] : []),
		...lines,
		...broken,
		...(hint ? [hint] : []),
		`Fix only what is named, using the real API in each fix, then run \`${command}\` again. Stop after 3 rounds and report what is left.`,
	].join("\n");
}
