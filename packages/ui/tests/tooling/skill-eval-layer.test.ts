import { describe, expect, it } from "bun:test";
import {
	agentCommand,
	parseClaude,
	parseCodexRollout,
	parseModel,
} from "../../../../tools/skill-eval/agents.ts";
import { aggregate, pairedDifferences } from "../../../../tools/skill-eval/aggregate.ts";
import { compareReports } from "../../../../tools/skill-eval/compare.ts";
import {
	armLabel,
	codexConfig,
	layerCommand,
	pointMcpAtLocalBuild,
	variantsOf,
} from "../../../../tools/skill-eval/layer.ts";
import { renderReport } from "../../../../tools/skill-eval/report.ts";
import { runId } from "../../../../tools/skill-eval/run.ts";
import { reportOf, run } from "./skill-eval-fixtures.ts";

// #1587 with #1586: the `with` arm is what `codeatlas-ui init --agents <agent> --write` writes, and what the
// agent's hooks did is read from its own event stream, never assumed.

const hook = (event: string, stdout: unknown, name = event) => [
	{ type: "system", subtype: "hook_started", hook_event: event, hook_name: name },
	{
		type: "system",
		subtype: "hook_response",
		hook_event: event,
		hook_name: name,
		exit_code: 0,
		outcome: "success",
		stdout: JSON.stringify(stdout),
	},
];
const stream = (events: unknown[]) => events.map((e) => JSON.stringify(e)).join("\n");

describe("the agent layer is `init --agents`", () => {
	it("runs the local build's init for the agent of the model", () => {
		expect(layerCommand("claude")).toEqual([
			"node_modules/.bin/codeatlas-ui",
			"init",
			"--agents",
			"claude",
			"--write",
		]);
		expect(layerCommand("codex").slice(2)).toEqual(["--agents", "codex", "--write"]);
	});

	it("points the MCP entry of .mcp.json at the local build, keeping the rest", () => {
		const init = JSON.stringify({
			mcpServers: {
				"codeatlas-ui": {
					command: "npx",
					args: ["-y", "-p", "@codeatlasdev/ui@4.6.0", "ca-ui-mcp"],
				},
				mine: { command: "x" },
			},
		});
		const out = JSON.parse(
			pointMcpAtLocalBuild(".mcp.json", init, "/p/node_modules/.bin/ca-ui-mcp")
		);
		expect(out.mcpServers["codeatlas-ui"]).toEqual({
			command: "/p/node_modules/.bin/ca-ui-mcp",
			args: [],
		});
		expect(out.mcpServers.mine).toEqual({ command: "x" });
	});

	it("does the same inside the fenced block of .codex/config.toml", () => {
		const init = `# codeatlas-ui:start
[mcp_servers.codeatlas-ui]
command = "npx"
args = ["-y", "-p", "@codeatlasdev/ui@4.6.0", "ca-ui-mcp"]
# codeatlas-ui:end
`;
		const out = pointMcpAtLocalBuild(".codex/config.toml", init, "/p/node_modules/.bin/ca-ui-mcp");
		expect(out).toContain('command = "/p/node_modules/.bin/ca-ui-mcp"');
		expect(out).toContain("args = []");
		expect(out).not.toContain("npx");
		expect(out).toContain("# codeatlas-ui:start");
	});

	it("leaves a file it does not know untouched", () => {
		expect(pointMcpAtLocalBuild("README.md", "npx", "/x")).toBe("npx");
	});

	it("writes a codex home with the model and the project trust, and no MCP of its own", () => {
		const toml = codexConfig({ model: "gpt-x", effort: "low" }, "/tmp/p");
		expect(toml).toContain('model = "gpt-x"');
		expect(toml).toContain('model_reasoning_effort = "low"');
		expect(toml).toContain('[projects."/tmp/p"]');
		expect(toml).toContain('trust_level = "trusted"');
		expect(toml).not.toContain("mcp_servers");
	});

	it("keeps the project's hooks for claude: project settings, hook events, its own MCP file", () => {
		const cmd = agentCommand({
			spec: parseModel("claude:sonnet"),
			root: "/p",
			prompt: "go",
			withMcp: true,
			home: "/h",
			maxUsd: 5,
		}).cmd.join(" ");
		expect(cmd).toContain("--setting-sources project");
		expect(cmd).toContain("--include-hook-events");
		expect(cmd).toContain("--mcp-config .mcp.json");
		expect(cmd).not.toContain("dangerously");
	});

	it("trusts the hooks of codex only in the `hooks trusted` variant, and keeps the sandbox", () => {
		const cmd = (withMcp: boolean, hooksTrusted: boolean) =>
			agentCommand({
				spec: parseModel("codex:gpt-x"),
				root: "/p",
				prompt: "go",
				withMcp,
				hooksTrusted,
				home: "/h",
				maxUsd: 5,
			}).cmd;
		expect(cmd(true, true)).toContain("--dangerously-bypass-hook-trust");
		expect(cmd(true, false)).not.toContain("--dangerously-bypass-hook-trust");
		expect(cmd(false, false)).not.toContain("--dangerously-bypass-hook-trust");
		for (const [w, t] of [
			[true, true],
			[true, false],
			[false, false],
		] as const) {
			expect(cmd(w, t).join(" ")).toContain("-s workspace-write");
			expect(cmd(w, t)).not.toContain("--dangerously-bypass-approvals-and-sandbox");
			expect(cmd(w, t)).not.toContain("danger-full-access");
		}
	});

	it("gives codex `with` two named variants and every other arm one run", () => {
		expect(variantsOf("codex", "with")).toEqual(["hooks trusted", "hooks untrusted"]);
		expect(variantsOf("codex", "without")).toEqual([undefined]);
		expect(variantsOf("claude", "with")).toEqual([undefined]);
		expect(armLabel("with", "hooks trusted")).toBe("with (hooks trusted)");
		expect(armLabel("with")).toBe("with");
	});

	it("is zero, not absent, for a run whose hooks never fired", () => {
		const h = parseClaude(stream([{ type: "result", result: "done", usage: {} }])).activity.hooks;
		expect(h).toMatchObject({
			sessionStart: 0,
			postToolUse: 0,
			stop: 0,
			stopBlocks: 0,
			fedBack: 0,
		});
	});

	it("ignores a hook that is not ours and a response without output", () => {
		const other = hook("PostToolUse", {
			hookSpecificOutput: { additionalContext: "lint says 5 problems" },
		});
		const h = parseClaude(stream(other)).activity.hooks;
		expect(h).toMatchObject({ postToolUse: 1, fedBack: 0 });
	});
});

describe("hooks in a codex session", () => {
	const msg = (text: string, role = "user") =>
		JSON.stringify({
			type: "response_item",
			payload: { type: "message", role, content: [{ type: "input_text", text }] },
		});

	it("reads findings fed back from the rollout, which is where codex exec shows a hook's message", () => {
		const rollout = [
			msg("# AGENTS.md ... A hook may run the check after each edit"),
			msg("Stop hook feedback:\ncodeatlas-ui check: 2 findings in 1 file.\n- a\n- b"),
			msg("hook context: codeatlas-ui check: 1 finding in 1 file.\n- c"),
		].join("\n");
		const h = parseCodexRollout(rollout);
		expect(h.fedBack).toBe(3);
		expect(h.stopBlocks).toBe(1);
		expect(h.source).toBe("rollout");
	});

	it("sees the SessionStart hook's context in the record", () => {
		// Measured: Codex records a hook's context as a `developer` message.
		const h = parseCodexRollout(
			msg(
				"codeatlas-ui is set up in this project. For any screen, read the `codeatlas-ui` skill first.",
				"developer"
			)
		);
		expect(h.sessionStart).toBe(1);
		expect(h.fedBack).toBe(0);
	});

	it("does not count what the model itself said", () => {
		const h = parseCodexRollout(msg("codeatlas-ui check: 4 findings in 1 file.", "assistant"));
		expect(h.fedBack).toBe(0);
	});

	it("is zero for a session in which no hook said anything", () => {
		const h = parseCodexRollout(
			msg("# AGENTS.md\nA hook may run the check after each edit and before you stop")
		);
		expect(h).toMatchObject({ fedBack: 0, stopBlocks: 0 });
	});
});

describe("hooks in the report", () => {
	it("has a table of hook activity and says when a run has none recorded (a v0 run)", () => {
		const hooked = run({
			arm: "with",
			activity: {
				toolCalls: 3,
				skills: [],
				mcpCalls: 0,
				ranCheck: false,
				ranAudit: false,
				denied: 0,
				hooks: {
					sessionStart: 1,
					postToolUse: 2,
					stop: 3,
					stopBlocks: 2,
					released: 0,
					fedBack: 5,
					source: "stream",
				},
			},
		});
		const md = renderReport(
			reportOf([hooked, run({ arm: "with", model: "codex:gpt-x" })], {
				variant: "v0 (manual skill+MCP layer, before init --agents)",
			})
		);
		expect(md).toContain(
			"# Skill evaluation: baseline v0 (manual skill+MCP layer, before init --agents)"
		);
		expect(md).toContain("## Hooks");
		expect(md).toMatch(
			/\|\s*claude:sonnet\s*\|\s*with\s*\|\s*1\s*\|\s*1\.0\s*\/\s*2\.0\s*\/\s*3\.0\s*\|\s*2\.0\s*\|\s*5\.0\s*\|/
		);
		expect(md).toContain("not recorded");
	});

	it("says measured, not assumed, that codex hooks did not run when no baseline file was left", () => {
		const codex = (baselineWritten: boolean) =>
			run({
				arm: "with",
				model: "codex:gpt-x",
				activity: {
					toolCalls: 1,
					skills: [],
					mcpCalls: 0,
					ranCheck: false,
					ranAudit: false,
					denied: 0,
					hooks: {
						sessionStart: 0,
						postToolUse: 0,
						stop: 0,
						stopBlocks: 0,
						released: 0,
						fedBack: 0,
						source: "rollout",
						baselineWritten,
					},
				},
			});
		expect(renderReport(reportOf([codex(false)]))).toContain("did not run");
		expect(renderReport(reportOf([codex(true)]))).not.toContain("did not run");
	});
});

const rolloutHooks = (baselineWritten: boolean) => ({
	toolCalls: 1,
	skills: [],
	mcpCalls: 0,
	ranCheck: false,
	ranAudit: false,
	denied: 0,
	hooks: {
		sessionStart: 0,
		postToolUse: 0,
		stop: 0,
		stopBlocks: 0,
		released: 0,
		fedBack: 0,
		source: "rollout" as const,
		baselineWritten,
	},
});

describe("codex `with` has two variants, never merged", () => {
	const base = { model: "codex:gpt-x" };
	const results = [
		run({ ...base, arm: "without", score: 100 }),
		run({
			...base,
			arm: "with",
			variant: "hooks trusted",
			score: 90,
			activity: rolloutHooks(true),
		}),
		run({
			...base,
			arm: "with",
			variant: "hooks untrusted",
			score: 60,
			activity: rolloutHooks(false),
		}),
	];

	it("makes a cell and a pair for each variant", () => {
		const cells = aggregate(results);
		expect(cells.map((c) => armLabel(c.arm, c.variant)).sort()).toEqual([
			"with (hooks trusted)",
			"with (hooks untrusted)",
			"without",
		]);
		const pairs = pairedDifferences(results);
		expect(pairs.map((p) => `${p.variant}:${p.score.mean}`).sort()).toEqual([
			"hooks trusted:-10",
			"hooks untrusted:-40",
		]);
	});

	it("keeps the run ids apart", () => {
		const ctx = {
			task: { id: "t" } as never,
			arm: "with" as const,
			spec: parseModel("codex:gpt-x"),
			rep: 1,
		};
		expect(runId({ ...ctx, variant: "hooks trusted" })).not.toBe(
			runId({ ...ctx, variant: "hooks untrusted" })
		);
		expect(runId({ ...ctx, variant: "hooks trusted" })).toContain("hooks-trusted");
	});

	it("shows both in the report tables, in the hooks table and in the JSON", () => {
		const r = reportOf(results);
		r.cells = aggregate(results);
		r.pairs = pairedDifferences(results);
		const md = renderReport(r);
		expect(md).toMatch(/\|\s*build-list\s*\|\s*codex:gpt-x\s*\|\s*with \(hooks trusted\)\s*\|/);
		expect(md).toMatch(/\|\s*build-list\s*\|\s*codex:gpt-x\s*\|\s*with \(hooks untrusted\)\s*\|/);
		expect(md).toMatch(
			/\|\s*codex:gpt-x\s*\|\s*with \(hooks trusted\)\s*\|\s*1\s*\|[^\n]*1\/1\s*\|/
		);
		expect(md).toMatch(
			/\|\s*codex:gpt-x\s*\|\s*with \(hooks untrusted\)\s*\|\s*1\s*\|[^\n]*0\/1\s*\|/
		);
		expect(
			JSON.parse(JSON.stringify(r)).results.map((x: { variant?: string }) => x.variant)
		).toEqual([undefined, "hooks trusted", "hooks untrusted"]);
	});

	it("compares them apart: one can get worse while the other holds", () => {
		const five = (variant: string, score: number) =>
			Array.from({ length: 5 }, (_, i) =>
				run({ ...base, arm: "with", variant, rep: i + 1, score: score + (i % 2) })
			);
		const old = reportOf([...five("hooks trusted", 90), ...five("hooks untrusted", 90)]);
		const next = reportOf([...five("hooks trusted", 90), ...five("hooks untrusted", 50)]);
		const c = compareReports(old, next);
		expect(c.rows).toHaveLength(2);
		expect(c.rows.find((r) => r.arm === "with (hooks trusted)")?.verdict).toBe("same");
		expect(c.rows.find((r) => r.arm === "with (hooks untrusted)")?.verdict).toBe("worse");
		expect(c.verdict).toBe("worse");
	});
});
