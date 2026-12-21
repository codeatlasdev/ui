import { describe, expect, it } from "bun:test";
import {
	AGENTS,
	BUDGET,
	EMIT_TARGETS,
	emit,
	STOP_CEILING,
	STOP_ROUNDS,
} from "../../src/cli/check/emit.ts";
import type { CheckFinding, CheckResult } from "../../src/cli/check/types.ts";

// The envelope each agent's hook reads, from the vendors' hook references (see the comment at the top of
// src/cli/check/emit.ts for the pages). One finding is enough to see a shape; a long list shows the limit.
const finding = (n: number, fix = "Use `variant`."): CheckFinding => ({
	rule: "unknown-prop",
	severity: "error",
	check: "c",
	why: "w",
	fix,
	measured: `\`Button\` has no prop \`varient${n}\``,
	message: "m",
	source: { file: `src/a${n % 3}.svelte`, line: n + 1, column: 9 },
});
const result = (n: number, fix?: string): CheckResult => ({
	files: ["src/a0.svelte"],
	findings: Array.from({ length: n }, (_, i) => finding(i, fix)),
	errors: [],
});
const CLEAN: CheckResult = { files: ["src/a.svelte"], findings: [], errors: [] };
const parse = (s: string) => JSON.parse(s);

describe("check --emit: the envelope of each agent after an edit", () => {
	const text = "codeatlas-ui check: 1 finding in 1 file.";

	it("Claude Code: PostToolUse hookSpecificOutput.additionalContext", () => {
		const out = parse(emit("claude", result(1)));
		expect(Object.keys(out)).toEqual(["hookSpecificOutput"]);
		expect(out.hookSpecificOutput.hookEventName).toBe("PostToolUse");
		expect(out.hookSpecificOutput.additionalContext).toStartWith(text);
		expect(out.hookSpecificOutput.additionalContext).toContain("src/a0.svelte:1:9 unknown-prop");
	});

	it("Codex: the same shape (plain stdout is ignored there)", () => {
		expect(parse(emit("codex", result(1)))).toEqual(parse(emit("claude", result(1))));
	});

	it("Cursor: additional_context", () => {
		const out = parse(emit("cursor", result(1)));
		expect(Object.keys(out)).toEqual(["additional_context"]);
		expect(out.additional_context).toStartWith(text);
	});

	it("Gemini CLI: AfterTool hookSpecificOutput.additionalContext, no decision", () => {
		const out = parse(emit("gemini", result(1)));
		expect(Object.keys(out)).toEqual(["hookSpecificOutput"]);
		expect(Object.keys(out.hookSpecificOutput)).toEqual(["additionalContext"]);
		expect(out.hookSpecificOutput.additionalContext).toStartWith(text);
	});

	it("Copilot: postToolUse additionalContext at the top level", () => {
		const out = parse(emit("copilot", result(1)));
		expect(Object.keys(out)).toEqual(["additionalContext"]);
		expect(out.additionalContext).toStartWith(text);
	});

	it("omp: the plain text its tool_result module returns as additionalContext", () => {
		const out = emit("omp", result(1));
		expect(out).toStartWith(text);
		expect(() => JSON.parse(out)).toThrow();
	});

	it("prints nothing to act on when clean: {} for the JSON agents, empty for omp", () => {
		for (const t of EMIT_TARGETS.filter((x) => !x.endsWith("-start")))
			expect(emit(t, CLEAN)).toBe(t.startsWith("omp") ? "" : "{}");
	});

	it("puts a note from the baseline under the head of the message", () => {
		const out = parse(
			emit("claude", result(1), { note: "2 findings already there are not listed." })
		);
		expect(out.hookSpecificOutput.additionalContext.split("\n").slice(0, 2)).toEqual([
			"codeatlas-ui check: 1 finding in 1 file.",
			"2 findings already there are not listed.",
		]);
	});
});

describe("check --emit: the envelope of each agent before it stops", () => {
	it("Claude Code and Codex: decision block with the findings as the reason", () => {
		for (const t of ["claude-stop", "codex-stop"]) {
			const out = parse(emit(t, result(2)));
			expect(Object.keys(out)).toEqual(["decision", "reason"]);
			expect(out.decision).toBe("block");
			expect(out.reason).toStartWith("codeatlas-ui check: 2 findings in 2 files.");
		}
	});

	it("Cursor: followup_message, the next user message", () => {
		const out = parse(emit("cursor-stop", result(1)));
		expect(Object.keys(out)).toEqual(["followup_message"]);
		expect(out.followup_message).toContain("unknown-prop");
	});

	it("Gemini CLI: AfterAgent decision deny with the reason as the retry prompt", () => {
		const out = parse(emit("gemini-stop", result(1)));
		expect(out.decision).toBe("deny");
		expect(out.reason).toContain("unknown-prop");
	});

	it("Copilot: agentStop decision block", () => {
		const out = parse(emit("copilot-stop", result(1)));
		expect(out.decision).toBe("block");
		expect(out.reason).toContain("unknown-prop");
	});

	it("blocks the stop STOP_ROUNDS times in a row, then lets the agent finish with the findings listed", () => {
		expect(STOP_ROUNDS).toBe(3);
		// The JSON agents; omp's plain text is the next test.
		const json = EMIT_TARGETS.filter((x) => x.endsWith("-stop") && x !== "omp-stop");
		for (const t of json)
			for (let round = 1; round <= STOP_ROUNDS; round++) {
				const out = parse(emit(t, result(1), { stopRound: round }));
				expect(out.decision ?? out.followup_message, `${t} round ${round}`).toBeTruthy();
			}
		// Past the last round nothing blocks: no decision, no follow-up message.
		for (const t of json) {
			const lines: string[] = [];
			const out = parse(
				emit(t, result(1), { stopRound: STOP_ROUNDS + 1, err: (l) => lines.push(l) })
			);
			expect(out.decision, t).toBeUndefined();
			expect(out.followup_message, t).toBeUndefined();
			// ...but the findings are not lost: in a field the person sees, or on stderr.
			const shown = out.systemMessage ?? lines.join("\n");
			expect(shown, t).toContain("src/a0.svelte:1:9 unknown-prop");
			expect(shown, t).toContain("3 rounds of fixes are used up");
		}
		// An edit hook is not a stop: the round does not silence it.
		expect(emit("claude", result(1), { stopRound: 9 })).toContain("additionalContext");
	});

	it("tells the person where the agent has a channel for it: systemMessage for Claude Code, Codex and Gemini CLI", () => {
		for (const agent of ["claude", "codex", "gemini"])
			expect(Object.keys(parse(emit(`${agent}-stop`, result(1), { stopRound: 4 })))).toEqual([
				"systemMessage",
			]);
		for (const agent of ["cursor", "copilot"])
			expect(emit(`${agent}-stop`, result(1), { stopRound: 4 })).toBe("{}");
	});

	it("never asks for more rounds than the agent's own loop guard allows", () => {
		for (const [agent, ceiling] of Object.entries(STOP_CEILING))
			expect(STOP_ROUNDS, agent).toBeLessThanOrEqual(ceiling);
	});

	it("session start: the context envelope of each agent, with the routing and the rule of the hook", () => {
		const start = (a: string) => emit(`${a}-start`, CLEAN);
		for (const a of ["claude", "codex"]) {
			const out = parse(start(a));
			expect(out.hookSpecificOutput.hookEventName).toBe("SessionStart");
			expect(out.hookSpecificOutput.additionalContext).toContain("`codeatlas-ui` skill");
		}
		expect(parse(start("cursor")).additional_context).toContain("`audit_screen`");
		expect(parse(start("gemini")).hookSpecificOutput.additionalContext).toContain("`check_svelte`");
		expect(parse(start("copilot")).additionalContext).toContain("only the findings that are new");
		// omp: the module injects it as a message before the first prompt, so it is the plain text.
		expect(start("omp")).toContain("`codeatlas-ui` skill");
		expect(start("omp").startsWith("{")).toBe(false);
		expect(parse(emit("claude-start", result(2))).hookSpecificOutput.additionalContext).toContain(
			"(2 already in the project are not listed)"
		);
	});

	// #1809: omp's `session_stop` continues the turn with `additionalContext`; the module wraps the plain text.
	it("omp stop: the findings as plain text, nothing when clean or once the rounds are used", () => {
		expect(EMIT_TARGETS).toContain("omp-stop");
		expect(emit("omp-stop", result(1), { stopRound: 1 })).toContain("src/a0.svelte");
		expect(emit("omp-stop", CLEAN)).toBe("");
		const errs: string[] = [];
		expect(emit("omp-stop", result(1), { stopRound: 4, err: (t) => errs.push(t) })).toBe("");
		expect(errs.join("")).toContain("rounds of fixes are used up");
		expect(() => emit("vim", CLEAN)).toThrow("unknown --emit target");
	});
});

describe("check --emit: size limits", () => {
	const long = result(
		400,
		"Use the prop named in the component, which `get_component` lists with its types."
	);
	const contextOf = (out: string) => {
		const o = parse(out);
		return (o.hookSpecificOutput?.additionalContext ??
			o.additionalContext ??
			o.additional_context) as string;
	};

	it("keeps the context of every agent under its budget and points to the full list", () => {
		for (const agent of AGENTS.filter((a) => a !== "omp")) {
			const spilled: string[] = [];
			const out = emit(agent, long, {
				spill: (t) => {
					spilled.push(t);
					return "/tmp/full.txt";
				},
			});
			const ctx = contextOf(out);
			expect(ctx.length).toBeLessThanOrEqual(BUDGET[agent]);
			expect(ctx).toMatch(/\n\d+ more findings left out: the full list is in \/tmp\/full\.txt\./);
			expect(spilled).toHaveLength(1);
			expect(spilled[0].split("\n")).toHaveLength(400);
		}
		const omp = emit("omp", long, { spill: () => "/tmp/full.txt" });
		expect(omp.length).toBeLessThanOrEqual(BUDGET.omp);
		expect(omp).toContain("/tmp/full.txt");
	});

	it("budgets stay under the documented limits: Claude 10,000 characters, Copilot 10 KB, Codex about 2,500 tokens", () => {
		expect(BUDGET.claude).toBeLessThan(10000);
		expect(BUDGET.copilot).toBeLessThan(10240);
		expect(BUDGET.codex).toBeLessThanOrEqual(2500 * 3);
	});

	it("counts the findings it left out exactly, and writes nothing when everything fits", () => {
		let wrote = 0;
		const fits = emit("claude", result(3), {
			spill: () => {
				wrote++;
				return "x";
			},
		});
		expect(wrote).toBe(0);
		expect(contextOf(fits)).not.toContain("left out");
		const out = contextOf(emit("codex", long, { spill: () => "f" }));
		const kept = (out.match(/^- src\//gm) ?? []).length;
		expect(out).toContain(`${400 - kept} more findings left out`);
	});
});
