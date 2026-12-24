// ─── WebMCP tool registry (#1188) ─────────────────────────────────────────────
// A page offers tools to the browser's agent through `modelContext`. Chrome's early preview put it on
// `navigator`, the spec text on `document`; apps differed (one read only `document`, so its tools
// never registered where the other API existed). One resolver reads both, and one handle undoes the
// registration. Plain TypeScript, no Svelte, nothing runs on the server.

/** The part of a WebMCP tool this module reads. Everything else on the object goes to the browser untouched. */
export interface AgentTool {
	name: string;
	description?: string;
	inputSchema?: unknown;
	/** Method syntax on purpose: a tool with a typed second argument (`defineChatTool`) is accepted too. */
	execute?(input: never, client?: unknown): unknown;
	annotations?: unknown;
}

/** The two methods the registry calls on `modelContext`. */
export interface ModelContextLike {
	registerTool(tool: never): unknown;
	unregisterTool(name: string): unknown;
}

/** Where to look: `document` first, then `navigator`. Injected for tests and non-window hosts. */
export interface AgentEnv {
	document?: { modelContext?: unknown };
	navigator?: { modelContext?: unknown };
}

export interface RegisterAgentToolsOptions {
	/** Aborting unregisters every tool this call registered. An already aborted signal registers nothing. */
	signal?: AbortSignal;
	/** Override `globalThis.document` and `globalThis.navigator`. */
	env?: AgentEnv;
}

export interface AgentToolsHandle {
	/** `false` when neither `document.modelContext` nor `navigator.modelContext` exists. */
	supported: boolean;
	/** Names the browser accepted, in call order. */
	registered: string[];
	/** Tools `registerTool` threw for (a duplicate name, an invalid schema), with the error. */
	failed: { name: string; error: unknown }[];
	/** Unregisters the tools this call registered. Safe to call twice; a throwing `unregisterTool` is skipped. */
	unregister(): void;
}

const isContext = (v: unknown): v is ModelContextLike =>
	typeof v === "object" &&
	v !== null &&
	typeof (v as ModelContextLike).registerTool === "function" &&
	typeof (v as ModelContextLike).unregisterTool === "function";

/** Identity helper that types a tool definition; the schema and `execute` stay yours. */
export function defineAgentTool<T extends AgentTool>(tool: T): T {
	return tool;
}

/** `document.modelContext`, else `navigator.modelContext`, else `undefined`. */
export function getModelContext(env?: AgentEnv): ModelContextLike | undefined {
	const doc = env ? env.document : (globalThis as AgentEnv).document;
	const nav = env ? env.navigator : (globalThis as AgentEnv).navigator;
	for (const candidate of [doc?.modelContext, nav?.modelContext])
		if (isContext(candidate)) return candidate;
	return undefined;
}

/**
 * Registers `tools` on the browser's `modelContext` and returns a handle. Without either API it does
 * nothing and `supported` is `false`; it never throws for a missing API or a rejected tool.
 *
 * ```ts
 * $effect(() => {
 *   const ctl = new AbortController();
 *   registerAgentTools(tools, { signal: ctl.signal });
 *   return () => ctl.abort();
 * });
 * ```
 */
export function registerAgentTools(
	tools: readonly AgentTool[],
	options: RegisterAgentToolsOptions = {}
): AgentToolsHandle {
	const { signal, env } = options;
	const context = getModelContext(env);
	const registered: string[] = [];
	const failed: AgentToolsHandle["failed"] = [];

	const unregister = () => {
		signal?.removeEventListener("abort", unregister);
		for (const name of registered.splice(0)) {
			try {
				context?.unregisterTool(name);
			} catch {
				// The browser already dropped it (navigation, a duplicate cleaned elsewhere): nothing to undo.
			}
		}
	};
	const handle: AgentToolsHandle = {
		supported: context !== undefined,
		registered,
		failed,
		unregister,
	};
	if (!context || signal?.aborted) return handle;

	for (const tool of tools) {
		try {
			context.registerTool(tool as never);
			registered.push(tool.name);
		} catch (error) {
			failed.push({ name: tool.name, error });
		}
	}
	signal?.addEventListener("abort", unregister, { once: true });
	return handle;
}
