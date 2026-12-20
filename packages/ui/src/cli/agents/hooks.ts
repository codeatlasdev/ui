/**
 * What `init --agents` writes for each agent's hooks and MCP entry. Every hook is one command,
 * `codeatlas-ui check --dir <project> --changed --emit <agent>[-stop]` (or `--emit <agent>-start` at the session
 * start): the envelope each agent reads comes from `check/emit.ts`, so nothing here knows a response format. The
 * package is always named in the command (`-p @codeatlasdev/ui`): a bare `bunx codeatlas-ui` downloads a different
 * package. Formats were verified on 2026-12-01 against the pages named in `check/emit.ts`.
 */
import { STOP_ROUNDS } from "../check/emit.ts";
import { child, type Json } from "./text.ts";

export const PACKAGE = "@codeatlasdev/ui";

/** The agents with a verified hook format; OpenCode has none and omp's hook is a module (`omp.ts`). */
export type HookAgent = "claude" | "codex" | "cursor" | "gemini" | "copilot";
export type Moment = "start" | "edit" | "stop";

/** How the CLI is reached: from the project's `node_modules` when the app depends on it, else through `npx`, pinned. */
export interface Launch {
	local: boolean;
	version: string;
}

/** The project directory as each agent's hook runtime spells it. */
const ROOT: Record<HookAgent, string> = {
	claude: '"$CLAUDE_PROJECT_DIR"',
	codex: '"$(git rev-parse --show-toplevel)"',
	gemini: '"$GEMINI_PROJECT_DIR"',
	// Cursor and Copilot run a project hook from the project root.
	cursor: ".",
	copilot: ".",
};

/** Marks a command as ours: every hook command this file writes contains it. */
export const OUR_HOOK = "codeatlas-ui check";

export function hookCommand(agent: HookAgent, moment: Moment, launch: Launch): string {
	const root = ROOT[agent];
	const bin = launch.local
		? `${root}/node_modules/.bin/codeatlas-ui`
		: `npx -y -p ${PACKAGE}@${launch.version} codeatlas-ui`;
	const target = moment === "edit" ? agent : `${agent}-${moment}`;
	const scope = moment === "start" ? "" : " --changed";
	return `${bin} check --dir ${root}${scope} --emit ${target}`;
}

/** The command of the MCP server: the same pinned package whether or not the app depends on it. */
export const mcpCommand = (version: string): { command: string; args: string[] } => ({
	command: "npx",
	args: ["-y", "-p", `${PACKAGE}@${version}`, "ca-ui-mcp"],
});

export const isOurMcp = (entry: unknown): boolean => JSON.stringify(entry).includes("ca-ui-mcp");

const isOurHook = (hook: unknown): boolean =>
	typeof (hook as { command?: unknown })?.command === "string" &&
	(hook as { command: string }).command.includes(OUR_HOOK);

interface Event {
	/** The name of the hook event in the agent's own spelling. */
	event: string;
	moment: Moment;
	matcher?: string;
}

interface HookFile {
	/** `grouped`: `{ matcher, hooks: [...] }` per event (Claude Code, Codex, Gemini CLI); `flat`: the hooks themselves. */
	shape: "grouped" | "flat";
	events: Event[];
	/** One hook entry, from its command and moment. */
	entry: (command: string, moment: Moment) => Json;
}

const sixty = { timeout: 60 };

export const HOOKS: Record<HookAgent, HookFile> = {
	claude: {
		shape: "grouped",
		events: [
			{ event: "SessionStart", moment: "start", matcher: "startup" },
			{ event: "PostToolUse", moment: "edit", matcher: "Edit|Write|MultiEdit" },
			{ event: "Stop", moment: "stop" },
		],
		entry: (command) => ({ type: "command", command, ...sixty }),
	},
	codex: {
		shape: "grouped",
		events: [
			{ event: "SessionStart", moment: "start", matcher: "startup" },
			{ event: "PostToolUse", moment: "edit", matcher: "apply_patch|Edit|Write" },
			{ event: "Stop", moment: "stop" },
		],
		entry: (command) => ({ type: "command", command, ...sixty }),
	},
	gemini: {
		shape: "grouped",
		events: [
			{ event: "SessionStart", moment: "start" },
			{ event: "AfterTool", moment: "edit", matcher: "write_file|replace" },
			{ event: "AfterAgent", moment: "stop" },
		],
		// Gemini CLI counts a hook's timeout in milliseconds.
		entry: (command, moment) => ({
			type: "command",
			name: `codeatlas-ui-${moment}`,
			command,
			timeout: 60000,
		}),
	},
	cursor: {
		shape: "flat",
		events: [
			{ event: "sessionStart", moment: "start" },
			{ event: "postToolUse", moment: "edit", matcher: "Write" },
			{ event: "stop", moment: "stop" },
		],
		// `loop_limit` is Cursor's own cap on follow-ups from a stop hook (its default is 5).
		entry: (command, moment) => ({
			command,
			timeout: 60,
			...(moment === "stop" ? { loop_limit: STOP_ROUNDS } : {}),
		}),
	},
	copilot: {
		shape: "flat",
		events: [
			{ event: "sessionStart", moment: "start" },
			{ event: "postToolUse", moment: "edit", matcher: "edit|create|apply_patch" },
			{ event: "agentStop", moment: "stop" },
		],
		entry: (command) => ({ type: "command", command, cwd: ".", timeoutSec: 60 }),
	},
};

/**
 * Sets our hooks in `hooks` (the object of events): each of ours is replaced where it stands or appended, and every
 * hook that is not ours, in the same group or another, stays as it was.
 */
export function setHooks(hooks: Json, agent: HookAgent, launch: Launch): string | void {
	const spec = HOOKS[agent];
	for (const { event, moment, matcher } of spec.events) {
		const list = hooks[event] ?? [];
		if (!Array.isArray(list)) return `\`hooks.${event}\` is not a list`;
		const ours = spec.entry(hookCommand(agent, moment, launch), moment);
		const group: Json | Json[] =
			spec.shape === "grouped"
				? { ...(matcher ? { matcher } : {}), hooks: [ours] }
				: { ...(matcher ? { matcher } : {}), ...ours };
		const next: unknown[] = [];
		let placed = false;
		for (const item of list as Json[]) {
			const inner = spec.shape === "grouped" ? (item.hooks as unknown[] | undefined) : undefined;
			const isOurs = spec.shape === "grouped" ? inner?.some(isOurHook) : isOurHook(item);
			if (!isOurs) {
				next.push(item);
				continue;
			}
			if (!placed) (next.push(group), (placed = true));
			// A group that held ours and the user's keeps the user's.
			const rest = inner?.filter((h) => !isOurHook(h));
			if (rest?.length) next.push({ ...item, hooks: rest });
		}
		if (!placed) next.push(group);
		hooks[event] = next;
	}
}

/** True when `hooks` already holds every hook of `agent` as `setHooks` writes it. */
export function hasHooks(hooks: unknown, agent: HookAgent): boolean {
	const spec = HOOKS[agent];
	return spec.events.every(({ event }) => {
		const list = (hooks as Json | undefined)?.[event];
		return (
			Array.isArray(list) &&
			list.some((item) =>
				spec.shape === "grouped"
					? (item?.hooks as unknown[] | undefined)?.some(isOurHook)
					: isOurHook(item)
			)
		);
	});
}

/** `settings.hooks` as an object to set into, created when absent; null when the user's value is another kind. */
export const hooksOf = (settings: Json): Json | null => child(settings, "hooks");
