import { describe, expect, it } from "bun:test";
import {
	agentCommand,
	parseClaude,
	parseCodexRollout,
	parseModel,
} from "../../../scripts/skill-eval/agents.ts";
import {
	codexConfig,
	layerCommand,
	pointMcpAtLocalBuild,
} from "../../../scripts/skill-eval/layer.ts";
import { renderReport } from "../../../scripts/skill-eval/report.ts";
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

	it("never bypasses the hook trust of codex", () => {
		const cmd = agentCommand({
			spec: parseModel("codex:gpt-x"),
			root: "/p",
			prompt: "go",
			withMcp: true,
			home: "/h",
			maxUsd: 5,
		}).cmd.join(" ");
		expect(cmd).not.toContain("bypass");
		expect(cmd).not.toContain("dangerously");
	});
});

describe("hooks in the claude stream", () => {
	const findings = "codeatlas-ui check: 3 findings in 1 file.\n- src/a.svelte:1:5 inline-style: x";
	const events = [
		...hook(
			"SessionStart",
			{ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "set up" } },
			"SessionStart:startup"
		),
		...hook(
			"PostToolUse",
			{ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: findings } },
			"PostToolUse:Write"
		),
		...hook("Stop", { decision: "block", reason: findings }),
		...hook("Stop", { decision: "block", reason: "codeatlas-ui check: 1 finding in 1 file.\n- a" }),
		...hook("Stop", { systemMessage: "codeatlas-ui check: 1 finding in 1 file.\n- a" }),
		...hook("Stop", {}),
	];

	it("counts each hook, the stops that blocked, the ones let go and the findings fed back", () => {
		const h = parseClaude(stream(events)).activity.hooks;
		expect(h).toMatchObject({
			sessionStart: 1,
			postToolUse: 1,
			stop: 4,
			stopBlocks: 2,
			released: 1,
			fedBack: 3 + 3 + 1,
			source: "stream",
		});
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
	const msg = (text: string) =>
		JSON.stringify({
			type: "response_item",
			payload: { type: "message", role: "user", content: [{ type: "input_text", text }] },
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
