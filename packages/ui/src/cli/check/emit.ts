/**
 * `codeatlas-ui check --emit <agent>`: the findings in the envelope each coding agent's hook reads, so a hook
 * is one command with no `jq` wrapper (#1583, #1596). Formats verified against each vendor's hook reference on
 * 2026-12-01; every `<agent>-stop` target is the hook that fires before the agent declares it is done.
 *
 *  agent    after an edit (stdout, exit 0)                              before it stops (stdout, exit 0)
 *  claude   {"hookSpecificOutput":{"hookEventName":"PostToolUse",       {"decision":"block","reason":…}
 *            "additionalContext":…}}                                     (skipped when `stop_hook_active`)
 *           https://code.claude.com/docs/en/hooks.md  (additionalContext, system reminder, 10,000 characters)
 *  codex    the same shape as Claude (plain stdout is ignored)           the same; plain text is invalid for Stop
 *           https://learn.chatgpt.com/docs/hooks.md  (additionalContext ≈ 2,500 tokens by default)
 *  cursor   {"additional_context":…}                                     {"followup_message":…} (the hook's
 *           https://docs.grok.com/build/agents-window/hooks.md           `loop_limit` caps the iterations)
 *  gemini   {"hookSpecificOutput":{"additionalContext":…}} (AfterTool)    {"decision":"deny","reason":…} (AfterAgent;
 *           https://geminicli.com/docs/hooks/reference/                  skipped when `stop_hook_active`)
 *  copilot  {"additionalContext":…} (postToolUse, 10 KB for all hooks)   {"decision":"block","reason":…} (agentStop;
 *           https://docs.github.com/en/copilot/reference/hooks-reference   skipped when `stop_hook_active`)
 *  omp      plain text: the `tool_result` hook module returns it as `additionalContext`
 *           (omp has no verified stop hook, so there is no `omp-stop`)
 *
 * Exit code: always 0 here. Exit 2 means "block" to Claude, Codex, Cursor and Gemini, and the finding is the
 * message, not a failure of the hook; a check that could not run at all exits 1 (a non-blocking error in all
 * of them). A clean check prints `{}` (valid, and "no action" for every agent above) or nothing for omp.
 */

import { agentReport, findingLine } from "./format.ts";
import type { CheckFinding, CheckResult } from "./types.ts";

export const AGENTS = ["claude", "codex", "cursor", "gemini", "copilot", "omp"] as const;
export type Agent = (typeof AGENTS)[number];

/** `claude`, `claude-stop`, ...: the agent and the moment its hook fires. */
export const EMIT_TARGETS: readonly string[] = AGENTS.flatMap((a) =>
	a === "omp" ? [a] : [a, `${a}-stop`]
);

/**
 * Characters of context one hook may send, under the vendor's limit: Claude 10,000 characters, Copilot 10 KB for
 * all hooks together, Codex about 2,500 tokens (counted at 2.4 characters per token, code and paths tokenize
 * dense). Cursor, Gemini and omp document no limit: the same conservative size.
 */
export const BUDGET: Record<Agent, number> = {
	claude: 9000,
	codex: 6000,
	cursor: 8000,
	gemini: 8000,
	copilot: 8000,
	omp: 8000,
};

export interface EmitOptions {
	/** The `stop_hook_active` the agent sent on stdin: this stop already continued once, so let it end. */
	stopHookActive?: boolean;
	/** Writes the full list and returns where, called only when the summary had to leave findings out. */
	spill?: (text: string) => string;
	/** The command the message tells the model to run again. */
	command?: string;
}

/** Lines of `result` that fit in `budget` characters, the rest pointed to by `spill`. */
function summarize(result: CheckResult, budget: number, { spill, command }: EmitOptions): string {
	const full = agentReport(result, command);
	if (full.length <= budget) return full;
	const kept: CheckResult = { files: result.files, findings: [], errors: result.errors };
	// Errors before warnings; each keeps its order in the file.
	const bySeverity = [...result.findings].sort(
		(a: CheckFinding, b: CheckFinding) =>
			Number(b.severity === "error") - Number(a.severity === "error")
	);
	const reserve = 300;
	let used = agentReport(kept, command).length + reserve;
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
	return `${agentReport(kept, command)}\n${more}`;
}

/**
 * The stdout of `--emit <target>` for `result`. Throws for a target that is not in `EMIT_TARGETS`.
 */
export function emit(target: string, result: CheckResult, options: EmitOptions = {}): string {
	if (!EMIT_TARGETS.includes(target)) throw new Error(`unknown --emit target "${target}"`);
	const stop = target.endsWith("-stop");
	const agent = target.replace(/-stop$/, "") as Agent;
	const clean = !result.findings.length && !result.errors.length;
	if (agent === "omp") return clean ? "" : summarize(result, BUDGET.omp, options);
	if (clean || (stop && options.stopHookActive)) return "{}";
	const text = summarize(result, BUDGET[agent], options);
	switch (agent) {
		case "claude":
		case "codex":
			return JSON.stringify(
				stop
					? { decision: "block", reason: text }
					: { hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: text } }
			);
		case "cursor":
			return JSON.stringify(stop ? { followup_message: text } : { additional_context: text });
		case "gemini":
			return JSON.stringify(
				stop
					? { decision: "deny", reason: text }
					: { hookSpecificOutput: { additionalContext: text } }
			);
		case "copilot":
			return JSON.stringify(
				stop ? { decision: "block", reason: text } : { additionalContext: text }
			);
	}
}
