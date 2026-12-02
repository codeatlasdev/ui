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
