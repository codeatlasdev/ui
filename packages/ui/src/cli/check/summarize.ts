// The findings of a check cut to what one hook may send, the rest written to a file (`spill.ts`).
import type { EmitOptions } from "./emit.ts";
import { agentReport, findingLine } from "./format.ts";
import type { CheckFinding, CheckResult } from "./types.ts";

/** Lines of `result` that fit in `budget` characters, the rest pointed to by `spill`. */
export function summarize(
	result: CheckResult,
	budget: number,
	{ spill, command, note }: EmitOptions
): string {
	const full = agentReport(result, command, note);
	if (full.length <= budget) return full;
	const kept: CheckResult = { files: result.files, findings: [], errors: result.errors };
	// Errors before warnings; each keeps its order in the file.
	const bySeverity = [...result.findings].sort(
		(a: CheckFinding, b: CheckFinding) =>
			Number(b.severity === "error") - Number(a.severity === "error")
	);
	const reserve = 300;
	let used = agentReport(kept, command, note).length + reserve;
	for (const f of bySeverity) {
		const line = `- ${findingLine(f)}\n`;
		if (used + line.length > budget) break;
		kept.findings.push(f);
		used += line.length;
	}
	const left = result.findings.length - kept.findings.length;
	const where = spill?.(
		`${result.findings.map(findingLine).join("\n")}\n${result.errors.map((e) => `${e.file}: could not check: ${e.message}`).join("\n")}`.trim()
	);
	const more = `${left} more finding${left === 1 ? "" : "s"} left out${where ? `: the full list is in ${where}` : ""}.`;
	return `${agentReport(kept, command, note)}\n${more}`;
}
