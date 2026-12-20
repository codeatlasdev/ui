import { describe, expect, it } from "bun:test";
import {
	agentCommand,
	type ModelSpec,
	parseClaude,
	parseCodex,
	unavailableReason,
} from "../../../../tools/skill-eval/agents.ts";
import { ModelGate } from "../../../../tools/skill-eval/run.ts";

// #1634: a run whose agent never worked (account usage limit, auth, rate limit) measures the account, not the
// model: in the first 5.0 baseline 100 of 105 codex rows were an exhausted quota scored as screens that did not
// render. And both arms may install a dependency: denying `bun add` broke the arm that followed the skill.

const lines = (events: unknown[]) => events.map((e) => JSON.stringify(e)).join("\n");
const quota =
	"You’ve hit your usage limit. Upgrade to Plus to continue using Codex, or try again at Dec 19th, 2026 2:19 AM.";

describe("an agent that never worked is unavailable, not a failed screen", () => {
	it("codex: a usage limit before any tool call", () => {
		const parsed = parseCodex(
			lines([
				{ type: "turn.failed", error: { message: quota } },
				{ type: "error", message: quota },
			])
		);
		expect(unavailableReason(parsed)).toContain("usage limit");
	});

	it("claude: an authentication or rate limit result with no tool call", () => {
		const parsed = parseClaude(
			lines([
				{
					type: "result",
					is_error: true,
					result: "API Error: 429 rate_limit_error: This request would exceed your rate limit",
				},
			])
		);
		expect(unavailableReason(parsed)).toContain("rate limit");
	});

	it("is a failure of the model once the agent did any work, whatever the error says", () => {
		const parsed = parseCodex(
			lines([
				{ type: "item.completed", item: { type: "command_execution", command: "ls src" } },
				{ type: "turn.failed", error: { message: quota } },
			])
		);
		expect(unavailableReason(parsed)).toBeUndefined();
	});

	it("is a failure of the model for any other error", () => {
		const parsed = parseCodex(
			lines([{ type: "turn.failed", error: { message: "stream disconnected" } }])
		);
		expect(unavailableReason(parsed)).toBeUndefined();
	});
});

describe("a model that stays unavailable is stopped", () => {
	it("after two unavailable runs in a row; an available run in between resets the count", () => {
		const gate = new ModelGate(2);
		gate.record("codex:luna", true);
		gate.record("codex:luna", false);
		gate.record("codex:luna", true);
		expect(gate.blocked("codex:luna")).toBe(false);
		gate.record("codex:luna", true);
		expect(gate.blocked("codex:luna")).toBe(true);
		expect(gate.blocked("claude:sonnet")).toBe(false);
	});
});

describe("codex may install a dependency inside the temp project", () => {
	const base = { root: "/tmp/p", prompt: "x", home: "/tmp/h", maxUsd: 1 };
	const codex: ModelSpec = { agent: "codex", model: "gpt" } as ModelSpec;

	it("codex gets network inside the workspace-write sandbox in both arms, never a sandbox bypass", () => {
		for (const withMcp of [false, true]) {
			const cmd = agentCommand({ ...base, spec: codex, withMcp, hooksTrusted: true }).cmd;
			expect(cmd.join(" ")).toContain("-s workspace-write");
			// every config override is a `-c <key=value>` pair; a lost `-c` turns the override into prompt text
			for (const kv of ['approval_policy="never"', "sandbox_workspace_write.network_access=true"])
				expect(cmd[cmd.indexOf(kv) - 1]).toBe("-c");
			expect(cmd).toContain("sandbox_workspace_write.network_access=true");
			expect(cmd).not.toContain("--dangerously-bypass-approvals-and-sandbox");
			expect(cmd.join(" ")).not.toContain("danger-full-access");
		}
	});
});

describe("what the harness denied is recorded, not only how many (#1644)", () => {
	it("keeps each denied tool and its command, clipped", () => {
		const parsed = parseClaude(
			lines([
				{
					type: "result",
					permission_denials: [
						{
							tool_name: "Bash",
							tool_input: {
								command: "(./node_modules/.bin/vite dev --port 5199 > /tmp/v.log 2>&1 &)",
							},
						},
						{ tool_name: "WebFetch", tool_input: { url: "http://localhost:5199/" } },
					],
				},
			])
		);
		expect(parsed.activity.denied).toBe(2);
		expect(parsed.activity.deniedTools).toEqual([
			"Bash: (./node_modules/.bin/vite dev --port 5199 > /tmp/v.log 2>&1 &)",
			"WebFetch: http://localhost:5199/",
		]);
	});
});

describe("claude runs its shell in the OS sandbox, never with permissions skipped (#1644)", () => {
	const base = { root: "/tmp/p", prompt: "x", home: "/tmp/h", maxUsd: 1 };
	const claude: ModelSpec = { agent: "claude", model: "sonnet" } as ModelSpec;
	const settingsOf = (cmd: string[]) => JSON.parse(cmd[cmd.indexOf("--settings") + 1]);

	it("auto-allows sandboxed shell commands, compound ones included, with no unsandboxed retry", () => {
		for (const withMcp of [false, true]) {
			const { sandbox } = settingsOf(agentCommand({ ...base, spec: claude, withMcp }).cmd);
			expect(sandbox.enabled).toBe(true);
			expect(sandbox.autoAllowBashIfSandboxed).toBe(true);
			expect(sandbox.allowUnsandboxedCommands).toBe(false);
			expect(sandbox.failIfUnavailable).toBe(true);
			expect(sandbox.network.allowLocalBinding).toBe(true);
			expect(sandbox.network.allowedDomains).toContain("registry.npmjs.org");
		}
	});

	it("no per-command Bash allowlist and no permission bypass", () => {
		const cmd = agentCommand({ ...base, spec: claude, withMcp: true }).cmd;
		const allowed = cmd[cmd.indexOf("--allowedTools") + 1].split(",");
		expect(allowed.filter((t) => t.startsWith("Bash("))).toEqual([]);
		expect(cmd).not.toContain("--dangerously-skip-permissions");
		expect(cmd.join(" ")).not.toContain("bypassPermissions");
	});
});
