import { describe, expect, it } from "bun:test";
import { AGENTS, BUDGET, EMIT_TARGETS, emit } from "../src/cli/check/emit.ts";
import type { CheckFinding, CheckResult } from "../src/cli/check/types.ts";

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
		for (const t of EMIT_TARGETS) expect(emit(t, CLEAN)).toBe(t === "omp" ? "" : "{}");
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

	it("lets the agent stop when this stop already continued once (stop_hook_active)", () => {
		for (const t of EMIT_TARGETS.filter((x) => x.endsWith("-stop")))
			expect(emit(t, result(1), { stopHookActive: true })).toBe("{}");
		// An edit hook is not a stop: the flag does not silence it.
		expect(emit("claude", result(1), { stopHookActive: true })).toContain("additionalContext");
	});

	it("has no omp stop target: its before-it-stops hook is not verified", () => {
		expect(EMIT_TARGETS).toContain("omp");
		expect(EMIT_TARGETS).not.toContain("omp-stop");
		expect(() => emit("omp-stop", CLEAN)).toThrow('unknown --emit target "omp-stop"');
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
