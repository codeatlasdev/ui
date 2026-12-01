/**
 * What `codeatlas-ui init --agents` wants on disk, per agent, as a list of operations. Nothing here touches the disk:
 * `apply.ts` runs the plan (or only reports it), `doctor.ts` compares it with what is there. Every operation is
 * additive and idempotent: a markdown or TOML file gets a fenced block, a JSON file gets our keys set one by one, a
 * skill directory is ours only when it carries the stamp, and a file whose content is the user's is left alone.
 */
import { GUIDE_START, withGuide } from "../agent-guide.ts";
import {
	type HookAgent,
	hasHooks,
	hooksOf,
	isOurMcp,
	type Launch,
	mcpCommand,
	setHooks,
} from "./hooks.ts";
import { OMP_HOOK_PATH, OMP_MANAGED, ompModule } from "./omp.ts";
import { INSTALL_SKILLS, readSkill } from "./skills.ts";
import { blockStart, child, editJson, HASH_FENCE, type Json, upsertBlock } from "./text.ts";

export const AGENT_IDS = [
	"claude",
	"codex",
	"omp",
	"cursor",
	"gemini",
	"copilot",
	"opencode",
] as const;
export type AgentId = (typeof AGENT_IDS)[number];

/** The result of an edit: the new text, a reason to leave the file alone, or a reason a person must edit it. */
export type Edit = { text: string } | { skip: string } | { manual: string };

export interface FileOp {
	kind: "file";
	path: string;
	agents: AgentId[];
	/** The new text of the file from its current one (null: it does not exist yet). Same text back means up to date. */
	edit: (current: string | null) => Edit;
	/** The version of ours in `current`, null when ours is not there. */
	installed: (current: string | null) => string | null;
	/** What the file is for, for the report. */
	what: string;
}

export interface SkillOp {
	kind: "skill";
	/** The directory of the skill, relative to the project. */
	path: string;
	agents: AgentId[];
	name: string;
	files: Map<string, Buffer>;
	what: string;
}

export type Op = FileOp | SkillOp;

export interface PlanContext {
	version: string;
	/** The directory the skills are copied from. */
	skillsDir: string;
	/** The app depends on the package, so its hooks call `node_modules/.bin/codeatlas-ui`. */
	local: boolean;
}

const PINNED = /@codeatlasdev\/ui@([^\s"'\\]+)/;
const versionIn = (text: string | null): string | null => text?.match(PINNED)?.[1] ?? null;

/** A JSON file whose edit sets our keys; `installed` reads the pinned version out of the text. */
const jsonOp = (
	path: string,
	agents: AgentId[],
	what: string,
	edit: (obj: Json) => string | void,
	installed: (obj: Json) => boolean
): FileOp => ({
	kind: "file",
	path,
	agents,
	what,
	edit: (current) => editJson(current, edit),
	installed: (current) => {
		if (!current) return null;
		try {
			return installed(JSON.parse(current)) ? (versionIn(current) ?? "local") : null;
		} catch {
			return null;
		}
	},
});

/** Sets `holder[key]` to our MCP entry; an entry of the user's under our name is theirs and stays. */
function setServer(holder: Json, key: string, entry: Json): string | void {
	if (key in holder && !isOurMcp(holder[key]))
		return `\`${key}\` is already defined and is not ours`;
	holder[key] = entry;
}

const mcpEntry = (version: string, extra: Json = {}): Json => ({
	...mcpCommand(version),
	...extra,
});

/** `mcpServers.codeatlas-ui` of a JSON file, with the file-specific extras. */
const mcpOp = (path: string, agents: AgentId[], version: string, extra: Json = {}): FileOp =>
	jsonOp(
		path,
		agents,
		"MCP server",
		(obj) => {
			const servers = child(obj, "mcpServers");
			if (!servers) return "`mcpServers` is not an object";
			return setServer(servers, "codeatlas-ui", mcpEntry(version, extra));
		},
		(obj) => isOurMcp((obj.mcpServers as Json | undefined)?.["codeatlas-ui"])
	);

/** `hooks` of a JSON file; `wrap` puts the `hooks` object under the file's own top-level shape. */
function hooksOp(path: string, agent: HookAgent, launch: Launch, top: Json = {}): FileOp {
	return jsonOp(
		path,
		[agent],
		"hooks",
		(obj) => {
			for (const [k, v] of Object.entries(top)) obj[k] ??= v;
			const hooks = hooksOf(obj);
			if (!hooks) return "`hooks` is not an object";
			return setHooks(hooks, agent, launch);
		},
		(obj) => hasHooks(obj.hooks, agent)
	);
}

const gitignoreOp = (agents: AgentId[]): FileOp => ({
	kind: "file",
	path: ".gitignore",
	agents,
	what: "ignores the session baseline",
	edit: (current) => ({
		text: upsertBlock(current, HASH_FENCE, HASH_FENCE.open, ".codeatlas/"),
	}),
	installed: (current) => (blockStart(current, HASH_FENCE) ? "ok" : null),
});

/** `AGENTS.md`: the same managed block `codeatlas-ui init` writes (routing, definition of done). */
const agentsMdOp = (agents: AgentId[]): FileOp => ({
	kind: "file",
	path: "AGENTS.md",
	agents,
	what: "routing to the skills and the definition of done",
	edit: (current) => ({ text: withGuide(current) }),
	installed: (current) => (current?.includes(GUIDE_START) ? "ok" : null),
});

/** `.codex/config.toml`: our server in a fenced block; the user's own TOML stays as it is. */
const codexConfigOp = (version: string): FileOp => {
	const server = [
		"[mcp_servers.codeatlas-ui]",
		'command = "npx"',
		`args = ["-y", "-p", "@codeatlasdev/ui@${version}", "ca-ui-mcp"]`,
	].join("\n");
	return {
		kind: "file",
		path: ".codex/config.toml",
		agents: ["codex"],
		what: "MCP server",
		edit: (current) => {
			const outside = current
				? current.replace(new RegExp(`${HASH_FENCE.open}[\\s\\S]*?${HASH_FENCE.close}`), "")
				: "";
			if (/^\s*\[mcp_servers\.["']?codeatlas-ui["']?\]/m.test(outside))
				return { skip: "`[mcp_servers.codeatlas-ui]` is already defined and is not ours" };
			return { text: upsertBlock(current, HASH_FENCE, HASH_FENCE.open, server) };
		},
		installed: (current) => (blockStart(current, HASH_FENCE) ? versionIn(current) : null),
	};
};

/** `.gemini/settings.json` reads AGENTS.md too once `context.fileName` names it. */
function geminiContext(obj: Json): string | void {
	const context = child(obj, "context");
	if (!context) return "`context` is not an object";
	const names = context.fileName ?? "GEMINI.md";
	const list = Array.isArray(names) ? names : [names];
	if (!list.every((n) => typeof n === "string")) return "`context.fileName` is not a list of names";
	if (!list.includes("AGENTS.md")) context.fileName = [...list, "AGENTS.md"];
}

const ompHookOp = (version: string): FileOp => ({
	kind: "file",
	path: OMP_HOOK_PATH,
	agents: ["omp"],
	what: "hook module (checks after an edit)",
	edit: (current) =>
		current !== null && !current.startsWith(OMP_MANAGED)
			? { skip: "exists and is not written by codeatlas-ui" }
			: { text: ompModule(version) },
	installed: (current) =>
		current?.startsWith(OMP_MANAGED)
			? (current.slice(OMP_MANAGED.length).split("\n")[0] ?? null)
			: null,
});

const opencodeOp = (path: string, version: string): FileOp =>
	jsonOp(
		path,
		["opencode"],
		"MCP server",
		(obj) => {
			const mcp = child(obj, "mcp");
			const servers = mcp && child(mcp, "servers");
			if (!servers) return "`mcp.servers` is not an object";
			return setServer(servers, "codeatlas-ui", {
				type: "local",
				command: [mcpCommand(version).command, ...mcpCommand(version).args],
			});
		},
		(obj) =>
			isOurMcp(((obj.mcp as Json | undefined)?.servers as Json | undefined)?.["codeatlas-ui"])
	);

/** Where each agent reads skills from: the shared directory, except Claude Code, which has its own. */
const SKILLS_AT: Record<AgentId, string> = {
	claude: ".claude/skills",
	codex: ".agents/skills",
	omp: ".agents/skills",
	cursor: ".agents/skills",
	gemini: ".agents/skills",
	copilot: ".agents/skills",
	opencode: ".agents/skills",
};

export interface PlanOptions {
	agents: readonly AgentId[];
	/** `opencode.jsonc` exists: it is the file OpenCode reads, so it is the one that is edited. */
	opencodeFile?: string;
}

/** The operations for `agents`, one per path: an agent that shares a file with another adds itself to it. */
export function plan(
	ctx: PlanContext,
	{ agents, opencodeFile = "opencode.json" }: PlanOptions
): Op[] {
	const launch: Launch = { local: ctx.local, version: ctx.version };
	const ops: Op[] = [agentsMdOp([...agents])];
	// Only a hook writes the baseline: an agent with none (OpenCode) needs no ignore entry.
	const hooked = agents.filter((a) => a !== "opencode");
	if (hooked.length) ops.push(gitignoreOp(hooked));
	for (const agent of agents) {
		switch (agent) {
			case "claude":
				ops.push(
					mcpOp(".mcp.json", ["claude"], ctx.version),
					hooksOp(".claude/settings.json", "claude", launch)
				);
				break;
			case "codex":
				ops.push(codexConfigOp(ctx.version), hooksOp(".codex/hooks.json", "codex", launch));
				break;
			case "omp":
				// omp reads the project's .mcp.json too; its hook is a module, not a settings file.
				ops.push(mcpOp(".mcp.json", ["omp"], ctx.version), ompHookOp(ctx.version));
				break;
			case "cursor":
				ops.push(
					mcpOp(".cursor/mcp.json", ["cursor"], ctx.version),
					hooksOp(".cursor/hooks.json", "cursor", launch, { version: 1 })
				);
				break;
			case "gemini":
				ops.push(
					jsonOp(
						".gemini/settings.json",
						["gemini"],
						"MCP server, hooks and AGENTS.md as context",
						(obj) => {
							const servers = child(obj, "mcpServers");
							if (!servers) return "`mcpServers` is not an object";
							const hooks = hooksOf(obj);
							if (!hooks) return "`hooks` is not an object";
							return (
								setServer(servers, "codeatlas-ui", mcpEntry(ctx.version)) ??
								setHooks(hooks, "gemini", launch) ??
								geminiContext(obj)
							);
						},
						(obj) =>
							isOurMcp((obj.mcpServers as Json | undefined)?.["codeatlas-ui"]) &&
							hasHooks(obj.hooks, "gemini")
					)
				);
				break;
			case "copilot":
				// Copilot CLI requires `tools` on a local server; `.github/mcp.json` is read by it alone.
				ops.push(
					mcpOp(".github/mcp.json", ["copilot"], ctx.version, { tools: ["*"] }),
					hooksOp(".github/hooks/codeatlas-ui.json", "copilot", launch, { version: 1 })
				);
				break;
			case "opencode":
				ops.push(opencodeOp(opencodeFile, ctx.version));
				break;
		}
	}
	for (const dir of new Set(agents.map((a) => SKILLS_AT[a])))
		for (const name of INSTALL_SKILLS)
			ops.push({
				kind: "skill",
				path: `${dir}/${name}`,
				agents: agents.filter((a) => SKILLS_AT[a] === dir),
				name,
				files: readSkill(ctx.skillsDir, name, ctx.version),
				what: name.startsWith("ca-") ? "command" : "skill",
			});
	return mergeByPath(ops);
}

/** One operation per path: two agents that write the same file run its edit once, with the union of their keys. */
function mergeByPath(ops: Op[]): Op[] {
	const byPath = new Map<string, Op>();
	for (const op of ops) {
		const seen = byPath.get(op.path);
		if (!seen) {
			byPath.set(op.path, op);
			continue;
		}
		seen.agents = [...new Set([...seen.agents, ...op.agents])];
		// `.mcp.json` for Claude Code and omp is the same entry: the first edit already holds it.
	}
	return [...byPath.values()];
}
