import { workspaceApps } from "../init-workspace.ts";
import { CODEX_HOOKS_FIX, CODEX_PROJECT_FIX } from "./codex-trust.ts";
import type { AgentId } from "./plan.ts";

/** What `init --agents` prints after the files: what the person still has to do for an agent to use them. */
export function notes(
	agents: readonly AgentId[],
	local: boolean,
	version: string,
	root: string
): string[] {
	const out: string[] = [];
	if (!local)
		out.push(
			workspaceApps(root)
				? `@codeatlasdev/ui is a dependency of the apps, not of this workspace root: the hooks run it through npx (pinned to ${version}) on every edit. Add it to the root devDependencies (\`"@codeatlasdev/ui": "catalog:"\` with a catalog) to run node_modules/.bin/codeatlas-ui instead.`
				: `@codeatlasdev/ui is not a dependency of this project: the hooks run it through npx (pinned to ${version}) on every edit. Add it as a dev dependency to run node_modules/.bin/codeatlas-ui instead.`
		);
	if (agents.includes("codex"))
		out.push(
			`Codex: it skips the hooks until you trust them (silently in codex exec): ${CODEX_HOOKS_FIX} (a changed hook asks again). The project must be trusted too, or .codex/config.toml and .codex/hooks.json do not load: ${CODEX_PROJECT_FIX}. \`codeatlas-ui doctor --agents\` reports both.`
		);
	if (agents.includes("claude"))
		out.push(
			"Claude Code: approve the codeatlas-ui MCP server from .mcp.json the first time it asks."
		);
	if (agents.includes("gemini"))
		out.push("Gemini CLI: confirm the project hooks when it asks (they are fingerprinted).");
	if (agents.includes("omp"))
		out.push(
			"omp: the before-it-stops check runs in the main session only; omp does not fire session_stop for subagents."
		);
	if (agents.includes("opencode"))
		out.push(
			"OpenCode: skills, MCP and the AGENTS.md block only; it has no verified hook to run the check."
		);
	return out;
}
