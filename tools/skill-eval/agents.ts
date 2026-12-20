import type { Activity, HookActivity, Usage } from "./types.ts";

// What the harness needs to know about each agent CLI: the command that runs a task headless inside one temp
// project, and how to read its event stream for usage, activity and a short transcript.

export type AgentName = "claude" | "codex";
export interface ModelSpec {
	agent: AgentName;
	/** The id passed to `--model` / `-m`. */
	model: string;
	/** `claude:sonnet`: the label of the report. */
	label: string;
	/** Codex only: the reasoning effort copied from the user's default config. */
	effort?: string;
}

export function parseModel(
	label: string,
	codexDefault?: { model: string; effort?: string }
): ModelSpec {
	const [agent, model] = label.split(":");
	if (agent === "claude" && model) return { agent, model, label };
	if (agent === "codex") {
		const m = model && model !== "default" ? model : codexDefault?.model;
		if (!m)
			throw new Error(`codex model "${label}": no model given and none in ~/.codex/config.toml`);
		return {
			agent,
			model: m,
			label: `codex:${m}`,
			effort: model && model !== "default" ? undefined : codexDefault?.effort,
		};
	}
	throw new Error(`unknown model "${label}" (claude:<model> or codex[:<model>])`);
}

/** `model` and `model_reasoning_effort` of a Codex config file's top level. */
export function codexDefaults(toml: string): { model: string; effort?: string } | undefined {
	const top = toml.split(/^\[/m)[0];
	const model = top.match(/^model\s*=\s*"([^"]+)"/m)?.[1];
	if (!model) return undefined;
	return { model, effort: top.match(/^model_reasoning_effort\s*=\s*"([^"]+)"/m)?.[1] };
}

/**
 * Same words in both arms: nobody answers questions, and the app's dev server the harness runs for the whole run
 * (#1649: an agent's own backgrounded server is denied in headless mode, and the skill lost its audit).
 */
export const wrapPrompt = (brief: string, devUrl: string) =>
	`You work alone in this project and nobody can answer questions: decide, do the work, and finish with a short summary of what you did. The app's dev server is already running at ${devUrl} and reloads when you save: use it, do not start another. Never kill processes by name (pkill, killall).\n\n${brief}`;

/**
 * Claude's shell runs in Claude Code's OS sandbox (https://code.claude.com/docs/en/sandboxing.md), auto-allowed and
 * with no unsandboxed retry: writes confined to the project, the temp directory and bun's cache, network to the npm
 * registry only, local ports open for a dev server. A per-command allowlist denied every compound command an agent
 * writes (`(bun add echarts | tail); ls`, `(vite dev > log &); sleep 6`), so a dependency never installed and the
 * skill's own audit had no page to open in 26 of 70 runs (#1644). Same boundary as codex `workspace-write`.
 */
export const claudeSandbox = (bunCache: string) => ({
	sandbox: {
		enabled: true,
		autoAllowBashIfSandboxed: true,
		allowUnsandboxedCommands: false,
		failIfUnavailable: true,
		filesystem: { allowWrite: [bunCache] },
		network: {
			allowLocalBinding: true,
			allowedDomains: ["registry.npmjs.org", "*.npmjs.org"],
		},
	},
});

export interface CommandIn {
	spec: ModelSpec;
	root: string;
	prompt: string;
	withMcp: boolean;
	/** Codex `with` only: the project's hooks are trusted (the one-time `/hooks` step, simulated; see `layer.ts`). */
	hooksTrusted?: boolean;
	/**
	 * Codex only: the temp HOME of the run. Codex reads user-level skills from `$HOME/.agents/skills`
	 * whatever `CODEX_HOME` says, and those would reach both arms; its own home is `<home>/.codex`.
	 */
	home: string;
	maxUsd: number;
}

export function agentCommand(i: CommandIn): { cmd: string[]; env: Record<string, string> } {
	if (i.spec.agent === "claude") {
		const allowed = [
			"Read",
			"Edit",
			"Write",
			"Glob",
			"Grep",
			"Skill",
			...(i.withMcp ? ["mcp__codeatlas-ui"] : []),
		];
		return {
			cmd: [
				"claude",
				"-p",
				i.prompt,
				"--output-format",
				"stream-json",
				"--verbose",
				"--include-hook-events",
				"--model",
				i.spec.model,
				"--setting-sources",
				"project",
				"--settings",
				JSON.stringify(claudeSandbox(`${process.env.HOME}/.bun/install/cache`)),
				"--strict-mcp-config",
				...(i.withMcp ? ["--mcp-config", ".mcp.json"] : []),
				"--permission-mode",
				"acceptEdits",
				"--permission-prompts",
				"none",
				"--allowedTools",
				allowed.join(","),
				"--no-session-persistence",
				"--max-budget-usd",
				String(i.maxUsd),
			],
			env: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1", DISABLE_AUTOUPDATER: "1" },
		};
	}
	return {
		cmd: [
			"codex",
			"exec",
			"-m",
			i.spec.model,
			...(i.spec.effort ? ["-c", `model_reasoning_effort="${i.spec.effort}"`] : []),
			"-C",
			i.root,
			"-s",
			"workspace-write",
			"-c",
			'approval_policy="never"',
			// Network inside the workspace-write sandbox, so either arm can install a dependency (#1634); the sandbox
			// itself stays on.
			"-c",
			"sandbox_workspace_write.network_access=true",
			"--skip-git-repo-check",
			// Codex runs a project hook only after a person trusts it (recorded against the hook's hash, granted in
			// `/hooks`: https://developers.openai.com/codex/hooks/, "Review and trust hooks"), and `init --agents codex`
			// tells the user to do that. `codex exec` has no one to ask, so the `with` arm, which has the hooks that
			// `init --agents` just wrote, passes the flag the doc gives for "one-off automation that already vets hook
			// sources": the harness generated these hooks itself. Only in the `hooks trusted` variant of `with` (the
			// `hooks untrusted` one is a user who skipped `/hooks`), and never the sandbox bypass.
			...(i.withMcp && i.hooksTrusted ? ["--dangerously-bypass-hook-trust"] : []),
			"--json",
			i.prompt,
		],
		env: {
			HOME: i.home,
			CODEX_HOME: `${i.home}/.codex`,
			BUN_INSTALL_CACHE_DIR: `${process.env.HOME}/.bun/install/cache`,
		},
	};
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export interface Parsed {
	usage: Usage;
	activity: Activity;
	transcript: string[];
	/** The agent's reported error, when its stream says it failed. */
	error?: string;
	/** The model the CLI says it ran (`claude-sonnet-5-5`). */
	modelResolved?: string;
}

const noActivity = (): Activity => ({
	toolCalls: 0,
	skills: [],
	mcpCalls: 0,
	ranCheck: false,
	ranAudit: false,
	denied: 0,
});

/** Strip what must never be saved: home paths, token-shaped strings. */
export function scrub(text: string, home: string, root: string): string {
	return text
		.split(root)
		.join("<project>")
		.split(home)
		.join("~")
		.replace(
			/\b(sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abp]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g,
			"<redacted>"
		)
		.replace(
			/(authorization|bearer|api[_-]?key|token|secret)(["']?\s*[:=]\s*["']?)[A-Za-z0-9._~+/-]{12,}/gi,
			"$1$2<redacted>"
		);
}

const TRANSCRIPT_LINES = 40;

const FINDINGS = /codeatlas-ui check: (\d+) finding/g;
/** Findings a hook message reports, from its `codeatlas-ui check: N findings` head. */
const findingsIn = (text: unknown): number => {
	let n = 0;
	for (const m of String(text ?? "").matchAll(FINDINGS)) n += Number(m[1]);
	return n;
};

const noHooks = (source: HookActivity["source"]): HookActivity => ({
	sessionStart: 0,
	postToolUse: 0,
	stop: 0,
	stopBlocks: 0,
	released: 0,
	fedBack: 0,
	source,
});

/** One `hook_response` event of the Claude stream: which hook ran and what it put in front of the model. */
function countClaudeHook(h: HookActivity, ev: { hook_event?: string; stdout?: string }) {
	let out: {
		decision?: string;
		reason?: string;
		systemMessage?: string;
		hookSpecificOutput?: { additionalContext?: string };
	} = {};
	try {
		out = JSON.parse(ev.stdout || "{}");
	} catch {
		// Not JSON: nothing of ours.
	}
	if (ev.hook_event === "SessionStart") h.sessionStart += 1;
	if (ev.hook_event === "PostToolUse") {
		h.postToolUse += 1;
		h.fedBack += findingsIn(out.hookSpecificOutput?.additionalContext);
	}
	if (ev.hook_event === "Stop") {
		h.stop += 1;
		if (out.decision === "block") {
			h.stopBlocks += 1;
			h.fedBack += findingsIn(out.reason);
		} else if (findingsIn(out.systemMessage)) h.released += 1;
	}
}

function note(a: Activity, tool: string, detail: string) {
	a.toolCalls += 1;
	if (tool.startsWith("mcp__") || tool === "mcp_tool_call") {
		a.mcpCalls += 1;
		if (/check_svelte/.test(tool + detail)) a.ranCheck = true;
		if (/audit_screen/.test(tool + detail)) a.ranAudit = true;
	}
	if (/codeatlas-ui(?:\.js)?\s+check\b/.test(detail)) a.ranCheck = true;
	if (/codeatlas-ui(?:\.js)?\s+audit\b/.test(detail)) a.ranAudit = true;
}

export function parseClaude(stdout: string): Parsed {
	const activity = noActivity();
	const usage: Usage = {};
	const transcript: string[] = [];
	let error: string | undefined;
	let modelResolved: string | undefined;
	let finalText = "";
	const hooks = noHooks("stream");
	activity.hooks = hooks;
	for (const line of stdout.split("\n")) {
		if (!line.startsWith("{")) continue;
		let ev: Record<string, unknown>;
		try {
			ev = JSON.parse(line);
		} catch {
			continue;
		}
		if (ev.type === "system" && ev.subtype === "init") modelResolved = String(ev.model ?? "");
		if (ev.type === "system" && ev.subtype === "hook_response")
			countClaudeHook(hooks, ev as { hook_event?: string; stdout?: string });
		if (ev.type === "assistant") {
			const content = (ev.message as { content?: unknown[] } | undefined)?.content ?? [];
			for (const c of content as {
				type: string;
				name?: string;
				input?: Record<string, unknown>;
				text?: string;
			}[]) {
				if (c.type === "tool_use" && c.name) {
					const input = c.input ?? {};
					const detail = String(
						input.command ?? input.file_path ?? input.path ?? input.skill ?? input.pattern ?? ""
					);
					if (c.name === "Skill") activity.skills.push(String(input.skill ?? ""));
					note(activity, c.name, detail);
					transcript.push(`tool ${c.name}: ${clip(oneLine(detail), 160)}`);
				} else if (c.type === "text" && c.text) finalText = c.text;
			}
		}
		if (ev.type === "result") {
			const u = (ev.usage ?? {}) as Record<string, number>;
			usage.inputTokens =
				(u.input_tokens ?? 0) +
				(u.cache_creation_input_tokens ?? 0) +
				(u.cache_read_input_tokens ?? 0);
			usage.cachedTokens = u.cache_read_input_tokens;
			usage.outputTokens = u.output_tokens;
			if (typeof ev.total_cost_usd === "number") usage.costUsd = ev.total_cost_usd;
			const denials = (Array.isArray(ev.permission_denials) ? ev.permission_denials : []) as {
				tool_name?: string;
				tool_input?: Record<string, unknown>;
			}[];
			activity.denied = denials.length;
			activity.deniedTools = denials.map((d) => {
				const input = d.tool_input ?? {};
				const what = input.command ?? input.url ?? input.file_path ?? input.path ?? "";
				return `${d.tool_name ?? "?"}: ${clip(oneLine(String(what)), 160)}`;
			});
			if (ev.is_error) error = clip(oneLine(String(ev.result ?? ev.subtype ?? "error")), 200);
			if (typeof ev.result === "string" && ev.result) finalText = ev.result;
		}
	}
	if (finalText) transcript.push(`final: ${clip(oneLine(finalText), 1200)}`);
	return { usage, activity, transcript: trim(transcript), error, modelResolved };
}

export function parseCodex(stdout: string): Parsed {
	const activity = noActivity();
	const usage: Usage = {};
	const transcript: string[] = [];
	let error: string | undefined;
	let finalText = "";
	for (const line of stdout.split("\n")) {
		if (!line.startsWith("{")) continue;
		let ev: {
			type?: string;
			item?: Record<string, unknown>;
			usage?: Record<string, number>;
			message?: string;
		};
		try {
			ev = JSON.parse(line);
		} catch {
			continue;
		}
		if (ev.type === "turn.completed" && ev.usage) {
			usage.inputTokens = (usage.inputTokens ?? 0) + (ev.usage.input_tokens ?? 0);
			usage.cachedTokens = (usage.cachedTokens ?? 0) + (ev.usage.cached_input_tokens ?? 0);
			usage.outputTokens = (usage.outputTokens ?? 0) + (ev.usage.output_tokens ?? 0);
		}
		if (ev.type === "error" || ev.type === "turn.failed")
			error = clip(oneLine(String(ev.message ?? JSON.stringify(ev))), 200);
		if (ev.type !== "item.completed" || !ev.item) continue;
		const it = ev.item;
		const kind = String(it.type);
		if (kind === "agent_message") finalText = String(it.text ?? "");
		else if (kind === "command_execution") {
			const cmd = String(it.command ?? "");
			note(activity, "shell", cmd);
			if (/\/\.agents\/skills\/|SKILL\.md/.test(cmd)) activity.skills.push("codeatlas-ui");
			transcript.push(`shell: ${clip(oneLine(cmd), 160)}`);
		} else if (kind === "file_change") {
			note(activity, "file_change", "");
			transcript.push(`file_change: ${clip(oneLine(JSON.stringify(it.changes ?? [])), 160)}`);
		} else if (kind === "mcp_tool_call") {
			const tool = `${String(it.server ?? "")}.${String(it.tool ?? "")}`;
			note(activity, "mcp_tool_call", tool);
			transcript.push(`mcp: ${tool}`);
		}
	}
	activity.skills = [...new Set(activity.skills)];
	if (finalText) transcript.push(`final: ${clip(oneLine(finalText), 1200)}`);
	return { usage, activity, transcript: trim(transcript), error };
}

/** The first lines and the closing message: a transcript is a summary, not a log. */
function trim(lines: string[]): string[] {
	if (lines.length <= TRANSCRIPT_LINES) return lines;
	const final = lines.at(-1)?.startsWith("final:") ? [lines.at(-1) as string] : [];
	const body = final.length ? lines.slice(0, -1) : lines;
	return [
		...body.slice(0, TRANSCRIPT_LINES - 1 - final.length),
		`… ${body.length - (TRANSCRIPT_LINES - 1 - final.length)} more`,
		...final,
	];
}

export const parseAgent = (spec: ModelSpec, stdout: string): Parsed =>
	spec.agent === "claude" ? parseClaude(stdout) : parseCodex(stdout);

/**
 * What the hooks said to a Codex model, from the session record under `CODEX_HOME/sessions` (`codex exec --json`
 * emits no hook events). Only what reached the model is visible: the SessionStart context, findings fed back and
 * stop blocks; a PostToolUse or Stop hook that ran and said nothing cannot be told from here, so those counts stay 0
 * and the report marks them not observable.
 */
export function parseCodexRollout(text: string): HookActivity {
	const h = noHooks("rollout");
	for (const line of text.split("\n")) {
		if (!line.startsWith("{")) continue;
		let ev: {
			type?: string;
			payload?: { type?: string; role?: string; content?: { text?: string }[] };
		};
		try {
			ev = JSON.parse(line);
		} catch {
			continue;
		}
		if (
			ev.type !== "response_item" ||
			ev.payload?.type !== "message" ||
			!["user", "developer"].includes(ev.payload.role ?? "")
		)
			continue;
		const body = (ev.payload.content ?? []).map((c) => c.text ?? "").join("\n");
		// The text of the SessionStart hook's context (`check/emit.ts`), which only the hook puts in a message.
		if (body.includes("codeatlas-ui is set up in this project")) h.sessionStart += 1;
		const n = findingsIn(body);
		if (!n) continue;
		h.fedBack += n;
		if (/Stop hook feedback/.test(body)) h.stopBlocks += 1;
	}
	return h;
}

/** Errors of the account or the service, never of the model's work: quota, auth, rate limit, overload. */
const UNAVAILABLE =
	/usage limit|rate[ _]limit|quota|insufficient[ _]credits?|credit balance|unauthori[sz]ed|authentication|not logged in|log ?in required|overloaded/i;

/**
 * Why the agent of a run never worked, or `undefined` when the run measures the model (#1634). Only an error of
 * the account or the service before any tool call counts: once the agent did any work, its failure is the model's.
 */
export function unavailableReason(p: Parsed): string | undefined {
	if (!p.error || p.activity.toolCalls > 0) return undefined;
	return UNAVAILABLE.test(p.error) ? p.error : undefined;
}
