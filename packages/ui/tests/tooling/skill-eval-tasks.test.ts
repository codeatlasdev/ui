import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
	agentCommand,
	codexDefaults,
	parseClaude,
	parseCodex,
	parseModel,
	scrub,
} from "../../../../tools/skill-eval/agents.ts";
import { briefOf, loadTasks } from "../../../../tools/skill-eval/run.ts";

const SEEDS = join(import.meta.dir, "../../../../tools/skill-eval/tasks/seeds");

describe("tasks", () => {
	const tasks = loadTasks();

	it("has 6 build tasks (list, record, form, dashboard, settings, chat) and 2 review tasks", () => {
		expect(
			tasks
				.filter((t) => t.kind === "build")
				.map((t) => t.screen)
				.sort()
		).toEqual(["chat", "dashboard", "form", "list", "record", "settings"]);
		expect(tasks.filter((t) => t.kind === "review")).toHaveLength(2);
	});

	it("has unique ids that match the file, both briefs and a route", () => {
		expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length);
		for (const t of tasks) {
			expect(t.brief.pt.length).toBeGreaterThan(40);
			expect(t.brief.en.length).toBeGreaterThan(40);
			expect(t.routes.length).toBeGreaterThan(0);
			expect(t.routes.every((r) => r.startsWith("/"))).toBe(true);
		}
	});

	it("gives a review task a seed on disk and an answer key with unique ids", () => {
		for (const t of tasks.filter((x) => x.kind === "review")) {
			expect(t.seed && existsSync(join(SEEDS, t.seed))).toBeTruthy();
			const ids = (t.answerKey ?? []).map((d) => d.id);
			expect(ids.length).toBeGreaterThanOrEqual(5);
			expect(new Set(ids).size).toBe(ids.length);
		}
	});

	it("writes the realistic data into the brief the agent receives", () => {
		const t = tasks.find((x) => x.id === "build-orders-list");
		expect(t && briefOf(t, "pt")).toContain("Fernando de Albuquerque");
		expect(t && briefOf(t, "pt")).toContain("Dados de exemplo:");
		expect(t && briefOf(t, "en")).toContain("Sample data:");
	});
});

describe("agent commands", () => {
	const base = { root: "/tmp/p", prompt: "go", home: "/tmp/h", maxUsd: 5 };

	it("never bypasses permissions or the sandbox; the only bypass is codex's hook trust", () => {
		for (const spec of [parseModel("claude:sonnet"), parseModel("codex:gpt-x")])
			for (const withMcp of [false, true])
				for (const hooksTrusted of [false, true]) {
					const { cmd } = agentCommand({ ...base, spec, withMcp, hooksTrusted });
					const line = cmd.join(" ");
					expect(line).not.toContain("danger-full-access");
					expect(line).not.toContain("--dangerously-bypass-approvals-and-sandbox");
					expect(line).not.toContain("--dangerously-skip-permissions");
					expect(cmd.filter((a) => a.includes("dangerously")).length).toBe(
						spec.agent === "codex" && withMcp && hooksTrusted ? 1 : 0
					);
				}
	});

	it("scopes claude to the project settings and its own MCP file only in the with arm", () => {
		const spec = parseModel("claude:sonnet");
		const without = agentCommand({ ...base, spec, withMcp: false }).cmd;
		const withMcp = agentCommand({ ...base, spec, withMcp: true }).cmd;
		expect(without).toContain("--strict-mcp-config");
		expect(without).not.toContain("--mcp-config");
		expect(withMcp.join(" ")).toContain("--mcp-config .mcp.json");
		expect(withMcp.join(" ")).toContain("--permission-mode acceptEdits");
	});

	it("runs codex in workspace-write with its own HOME and CODEX_HOME", () => {
		const { cmd, env } = agentCommand({ ...base, spec: parseModel("codex:gpt-x"), withMcp: true });
		expect(cmd.join(" ")).toContain("-s workspace-write");
		expect(cmd.join(" ")).toContain("-C /tmp/p");
		expect(env.CODEX_HOME).toBe("/tmp/h/.codex");
		expect(env.HOME).toBe("/tmp/h");
	});
});

describe("models", () => {
	it("reads the codex default from its config's top level only", () => {
		const toml = `model = "gpt-5.6-luna"\nmodel_reasoning_effort = "low"\n\n[profiles.x]\nmodel = "other"\n`;
		expect(codexDefaults(toml)).toEqual({ model: "gpt-5.6-luna", effort: "low" });
		expect(parseModel("codex", codexDefaults(toml)).label).toBe("codex:gpt-5.6-luna");
		expect(() => parseModel("codex")).toThrow("no model");
		expect(() => parseModel("gemini:x")).toThrow("unknown model");
	});
});

describe("event streams", () => {
	it("reads claude: cost, tokens, tool calls, the skill and the checkers", () => {
		const lines = [
			{ type: "system", subtype: "init", model: "claude-sonnet-5-5" },
			{
				type: "assistant",
				message: {
					content: [{ type: "tool_use", name: "Skill", input: { skill: "codeatlas-ui" } }],
				},
			},
			{
				type: "assistant",
				message: {
					content: [{ type: "tool_use", name: "mcp__codeatlas-ui__check_svelte", input: {} }],
				},
			},
			{
				type: "assistant",
				message: {
					content: [
						{
							type: "tool_use",
							name: "Bash",
							input: { command: "node_modules/.bin/codeatlas-ui audit http://127.0.0.1:5173 /" },
						},
					],
				},
			},
			{
				type: "result",
				total_cost_usd: 0.5,
				usage: { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 7 },
				result: "Done.",
				permission_denials: [{}],
			},
		];
		const p = parseClaude(lines.map((l) => JSON.stringify(l)).join("\n"));
		expect(p.usage).toEqual({ inputTokens: 100, cachedTokens: 90, outputTokens: 7, costUsd: 0.5 });
		expect(p.activity).toMatchObject({
			toolCalls: 3,
			skills: ["codeatlas-ui"],
			mcpCalls: 1,
			ranCheck: true,
			ranAudit: true,
			denied: 1,
		});
		expect(p.transcript.at(-1)).toBe("final: Done.");
		expect(p.modelResolved).toBe("claude-sonnet-5-5");
	});

	it("reads codex: tokens summed over turns and shell commands", () => {
		const lines = [
			{
				type: "item.completed",
				item: { type: "command_execution", command: "bunx codeatlas-ui check --format json" },
			},
			{ type: "item.completed", item: { type: "agent_message", text: "All done" } },
			{
				type: "turn.completed",
				usage: { input_tokens: 5, cached_input_tokens: 2, output_tokens: 3 },
			},
			{
				type: "turn.completed",
				usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1 },
			},
		];
		const p = parseCodex(lines.map((l) => JSON.stringify(l)).join("\n"));
		expect(p.usage).toEqual({ inputTokens: 6, cachedTokens: 2, outputTokens: 4 });
		expect(p.activity.ranCheck).toBe(true);
		expect(p.activity.ranAudit).toBe(false);
	});

	it("keeps a transcript short and scrubbed", () => {
		// Built at run time: a literal token-shaped string in the source is what the secret scanner looks for.
		const fakeValue = "x".repeat(20);
		const fakeKey = `sk-${"y".repeat(24)}`;
		const text = scrub(
			`cd /Users/me/proj/x && token=${fakeValue} ${fakeKey} ~`,
			"/Users/me",
			"/Users/me/proj/x"
		);
		expect(text).not.toContain("/Users/me");
		expect(text).not.toContain(fakeValue);
		expect(text).not.toContain(fakeKey);
		const many = Array.from({ length: 200 }, (_, i) =>
			JSON.stringify({
				type: "assistant",
				message: { content: [{ type: "tool_use", name: "Read", input: { file_path: `f${i}` } }] },
			})
		);
		expect(parseClaude(many.join("\n")).transcript.length).toBeLessThanOrEqual(40);
	});
});
