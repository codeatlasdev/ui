/**
 * `codeatlas-ui check --emit <agent>`: the findings in the envelope each coding agent's hook reads, so a hook
 * is one command with no `jq` wrapper (#1583, #1596). Formats verified against each vendor's hook reference on
 * 2026-12-01; every `<agent>-stop` target is the hook that fires before the agent declares it is done.
 *
 *  agent    after an edit (stdout, exit 0)                              before it stops (stdout, exit 0)
 *  claude   {"hookSpecificOutput":{"hookEventName":"PostToolUse",       {"decision":"block","reason":…}, then
 *            "additionalContext":…}}                                     {"systemMessage":…} once the rounds are used
 *           https://code.claude.com/docs/en/hooks.md  (additionalContext, system reminder, 10,000 characters)
 *  codex    the same shape as Claude (plain stdout is ignored)           the same; plain text is invalid for Stop
 *           https://learn.chatgpt.com/docs/hooks.md  (additionalContext ≈ 2,500 tokens by default)
 *  cursor   {"additional_context":…}                                     {"followup_message":…} (the hook's
 *           https://docs.grok.com/build/agents-window/hooks.md           `loop_limit` caps the iterations), then {}
 *  gemini   {"hookSpecificOutput":{"additionalContext":…}} (AfterTool)    {"decision":"deny","reason":…} (AfterAgent),
 *           https://geminicli.com/docs/hooks/reference/                  then {"systemMessage":…}
 *  copilot  {"additionalContext":…} (postToolUse, 10 KB for all hooks)   {"decision":"block","reason":…} (agentStop),
 *           https://docs.github.com/en/copilot/reference/hooks-reference   then {}
 *  omp      plain text: the `tool_result` hook module returns it as `additionalContext`
 *           (omp has no verified stop hook, so there is no `omp-stop`)
 *
 * `<agent>-start` is the hook that fires when a session starts: it records the baseline (`baseline.ts`) and answers
 * with the context envelope of that agent (omp has none: its module runs `check --baseline` itself) (Claude Code and Codex `SessionStart` hookSpecificOutput.additionalContext,
 * Cursor `additional_context`, Gemini CLI hookSpecificOutput.additionalContext, Copilot `additionalContext`).
 *
 * Stop hooks block at most `STOP_ROUNDS` times in a row (see `stop.ts`); after that the agent is let go and the
 * findings are shown to the person where the agent has a channel for it (`systemMessage`: Claude Code, Codex and
 * Gemini CLI; stderr for Cursor and Copilot, which document none).
 *
 * Exit code: always 0 here. Exit 2 means "block" to Claude, Codex, Cursor and Gemini, and the finding is the
 * message, not a failure of the hook; a check that could not run at all exits 1 (a non-blocking error in all
 * of them). A clean check prints `{}` (valid, and "no action" for every agent above) or nothing for omp.
 */

import { agentReport, findingLine } from "./format.ts";
import type { CheckFinding, CheckResult } from "./types.ts";

export const AGENTS = ["claude", "codex", "cursor", "gemini", "copilot", "omp"] as const;
export type Agent = (typeof AGENTS)[number];

/** `claude`, `claude-stop`, `claude-start`, ...: the agent and the moment its hook fires. */
export const EMIT_TARGETS: readonly string[] = AGENTS.flatMap((a) =>
	a === "omp" ? [a] : [a, `${a}-stop`, `${a}-start`]
);

/** Times in a row a stop hook may send the agent back to fix findings; the next stop is let through. */
export const STOP_ROUNDS = 3;

/**
 * The most each agent's own loop guard allows: Claude Code 8 continuations (`stop_hook_active`), Copilot 8 ("After 8
 * consecutive block continuations the CLI ends the turn anyway"), Cursor 5 (`loop_limit` default). Codex and Gemini CLI
 * document none, so `STOP_ROUNDS` is the only cap there. A test keeps `STOP_ROUNDS` under every number in this table.
 */
export const STOP_CEILING = { claude: 8, copilot: 8, cursor: 5 } as const;

/** Agents whose hook output has a field the person sees (`systemMessage`). */
const SHOWS_SYSTEM_MESSAGE = new Set<Agent>(["claude", "codex", "gemini"]);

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
	/** Which stop this is in a row (1 for the first, see `nextRound`): past `STOP_ROUNDS` the agent is let go. */
	stopRound?: number;
	/** A line under the head of the message, for what the findings do not say (the baseline, see `command.ts`). */
	note?: string;
	/** Where the findings go for an agent that has no `systemMessage` when it is let go (stderr). */
	err?: (text: string) => void;
	/** Writes the full list and returns where, called only when the summary had to leave findings out. */
	spill?: (text: string) => string;
	/** The command the message tells the model to run again. */
	command?: string;
}

/** Lines of `result` that fit in `budget` characters, the rest pointed to by `spill`. */
function summarize(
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

/** What a session-start hook tells the model: the routing and the rule of the hook, in one short message. */
export const startText = (known: number): string =>
	`codeatlas-ui is set up in this project. For any screen, page or component built with @codeatlasdev/ui, read the \`codeatlas-ui\` skill first. A screen is done when \`check_svelte\` (MCP, or \`codeatlas-ui check --changed\`) and \`audit_screen\` are clean, or every finding is answered. After each edit a hook reports only the findings that are new since this session started${known ? ` (${known} already in the project ${known === 1 ? "is" : "are"} not listed)` : ""}.`;

/** The `*-start` envelope of `agent`. */
function startEnvelope(agent: Exclude<Agent, "omp">, text: string): string {
	switch (agent) {
		case "claude":
		case "codex":
			return JSON.stringify({
				hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text },
			});
		case "cursor":
			return JSON.stringify({ additional_context: text });
		case "gemini":
			return JSON.stringify({ hookSpecificOutput: { additionalContext: text } });
		case "copilot":
			return JSON.stringify({ additionalContext: text });
	}
}

/**
 * The stdout of `--emit <target>` for `result`. Throws for a target that is not in `EMIT_TARGETS`.
 */
export function emit(target: string, result: CheckResult, options: EmitOptions = {}): string {
	if (!EMIT_TARGETS.includes(target)) throw new Error(`unknown --emit target "${target}"`);
	const moment = /-(stop|start)$/.exec(target)?.[1];
	const stop = moment === "stop";
	const agent = target.replace(/-(stop|start)$/, "") as Agent;
	if (moment === "start")
		return startEnvelope(agent as Exclude<Agent, "omp">, startText(result.findings.length));
	const clean = !result.findings.length && !result.errors.length;
	if (agent === "omp") return clean ? "" : summarize(result, BUDGET.omp, options);
	if (clean) return "{}";
	const round = options.stopRound ?? 1;
	const letGo = stop && round > STOP_ROUNDS;
	const text = letGo
		? `${summarize(result, BUDGET[agent], options)}\nNot sent back to the agent: ${STOP_ROUNDS} rounds of fixes are used up. Report what is left.`
		: summarize(result, BUDGET[agent], options);
	if (letGo) {
		if (SHOWS_SYSTEM_MESSAGE.has(agent)) return JSON.stringify({ systemMessage: text });
		options.err?.(text);
		return "{}";
	}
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
