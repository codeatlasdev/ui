/**
 * `--agents auto`: which coding agents this project or this machine uses. A project signal (a config directory or
 * file in the project) is stronger than a machine one (the binary on PATH, the agent's directory in the home
 * directory), but either is enough: the files written are small, ignorable and added, never replaced.
 */
import { accessSync, constants, existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { AGENT_IDS, type AgentId } from "./plan.ts";

/** Project files and directories that show an agent is used here, relative to the project. */
const PROJECT: Record<AgentId, string[]> = {
	claude: [".claude", "CLAUDE.md"],
	codex: [".codex"],
	omp: [".omp"],
	cursor: [".cursor", ".cursorrules"],
	gemini: [".gemini", "GEMINI.md"],
	copilot: [".github/copilot-instructions.md", ".github/hooks", ".github/instructions"],
	opencode: ["opencode.json", "opencode.jsonc", ".opencode"],
};

/** Paths in the home directory that show an agent is installed. */
const HOME: Record<AgentId, string[]> = {
	claude: [".claude"],
	codex: [".codex"],
	omp: [".omp"],
	cursor: [".cursor"],
	gemini: [".gemini"],
	copilot: [".copilot"],
	opencode: [".config/opencode", ".opencode"],
};

/** The commands an agent installs on PATH. */
const BINARIES: Record<AgentId, string[]> = {
	claude: ["claude"],
	codex: ["codex"],
	omp: ["omp"],
	cursor: ["cursor-agent", "cursor"],
	gemini: ["gemini"],
	copilot: ["copilot"],
	opencode: ["opencode"],
};

export interface Environment {
	/** The home directory; `""` looks nowhere. */
	home: string;
	/** The PATH, as the OS spells it. */
	path: string;
	/** `PATHEXT` on Windows. */
	pathExt?: string;
}

export const currentEnvironment = (home: string): Environment => ({
	home,
	path: process.env.PATH ?? "",
	pathExt: process.platform === "win32" ? (process.env.PATHEXT ?? ".EXE;.CMD") : undefined,
});

function onPath(name: string, { path, pathExt }: Environment): boolean {
	const exts = pathExt ? ["", ...pathExt.split(";")] : [""];
	return path
		.split(delimiter)
		.filter(Boolean)
		.some((dir) =>
			exts.some((ext) => {
				try {
					accessSync(join(dir, `${name}${ext}`), constants.X_OK);
					return true;
				} catch {
					return false;
				}
			})
		);
}

/** Why each detected agent was found: a project path, a home path or a binary. */
export function detectAgents(root: string, env: Environment): Map<AgentId, string> {
	const found = new Map<AgentId, string>();
	for (const agent of AGENT_IDS) {
		const project = PROJECT[agent].find((p) => existsSync(join(root, p)));
		if (project) {
			found.set(agent, project);
			continue;
		}
		const binary = BINARIES[agent].find((b) => onPath(b, env));
		if (binary) {
			found.set(agent, `${binary} on PATH`);
			continue;
		}
		const home = env.home && HOME[agent].find((p) => existsSync(join(env.home, p)));
		if (home) found.set(agent, `~/${home}`);
	}
	return found;
}
