// The agent layer of the `with` arm is whatever `codeatlas-ui init --agents <agent> --write` writes (#1586): the
// skills, the hooks (SessionStart baseline, PostToolUse check, Stop gate), the MCP entry and the AGENTS.md block.
// The harness adds nothing of its own except two things the package cannot know about a temp project: the MCP
// entry is pointed at the local build (`init` pins `npx @codeatlasdev/ui@<version>`, and that version is not
// published with these tools yet), and Codex gets the project marked trusted so its `.codex/` loads.

export const layerCommand = (agent: string): string[] => [
	"node_modules/.bin/codeatlas-ui",
	"init",
	"--agents",
	agent,
	"--write",
];

const OURS = /^(# codeatlas-ui:start\n[\s\S]*?# codeatlas-ui:end)$/m;

/** `init`'s MCP entry run from the project's own `node_modules`: the build under test, not a published one. */
export function pointMcpAtLocalBuild(path: string, text: string, bin: string): string {
	if (path.endsWith(".mcp.json")) {
		const json = JSON.parse(text);
		if (json.mcpServers?.["codeatlas-ui"])
			json.mcpServers["codeatlas-ui"] = { command: bin, args: [] };
		return `${JSON.stringify(json, null, 2)}\n`;
	}
	if (path.endsWith("config.toml"))
		return text.replace(OURS, (block) =>
			block
				.replace(/^command = .*$/m, `command = ${JSON.stringify(bin)}`)
				.replace(/^args = .*$/m, "args = []")
		);
	return text;
}

/** The temp `CODEX_HOME/config.toml`: the model of the run and the trust of the project; nothing else of the user's. */
export function codexConfig(m: { model: string; effort?: string }, root: string): string {
	const lines = [`model = ${JSON.stringify(m.model)}`];
	if (m.effort) lines.push(`model_reasoning_effort = ${JSON.stringify(m.effort)}`);
	lines.push("", `[projects.${JSON.stringify(root)}]`, 'trust_level = "trusted"');
	return `${lines.join("\n")}\n`;
}

export const HOOKS_TRUSTED = "hooks trusted";
export const HOOKS_UNTRUSTED = "hooks untrusted";

/** `with (hooks trusted)`: the arm and, for Codex `with`, which variant. The two variants are never merged. */
export const armLabel = (arm: string, variant?: string): string =>
	variant ? `${arm} (${variant})` : arm;

/**
 * The runs of an arm. Codex `with` has two, named: `hooks trusted` is the state after the one-time `/hooks` trust that
 * `init --agents codex` asks for (simulated with `--dangerously-bypass-hook-trust`, Codex's documented flag for
 * automation that vets its own hooks: it has no non-interactive trust command), and `hooks untrusted` is what a user
 * who skipped `/hooks` gets, the skill and the MCP server with the hooks silently skipped. Claude's project hooks load
 * with `--setting-sources project` and have no trust gate: one `with`.
 */
export const variantsOf = (agent: string, arm: string): (string | undefined)[] =>
	agent === "codex" && arm === "with" ? [HOOKS_TRUSTED, HOOKS_UNTRUSTED] : [undefined];
