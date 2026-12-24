/**
 * The omp hook. omp does not run shell hooks from a settings file: a hook is a module in `.omp/hooks/post/` that
 * registers handlers with `pi.on(...)`. This one runs the same `codeatlas-ui check --emit omp[-start|-stop]` as every
 * other agent (#1809): `session_start` records the baseline and keeps the start text, `before_agent_start` injects it
 * once as a message, `tool_result` returns the findings of an edit as `additionalContext` (delivered outside the tool
 * output, before the next request), and `session_stop` (main session only) sends the turn back with
 * `{ continue: true, additionalContext }` while findings are left (omp caps those at 8; `STOP_ROUNDS` is lower).
 * The CLI runs asynchronously, so a check never blocks omp's event loop. The file is ours as a whole: it starts
 * with `MANAGED` and is rewritten when stale. It imports nothing from omp, so it type-checks and loads without it.
 */
import { PACKAGE } from "./hooks.ts";

/** The first characters of the file; the rest of the line is the version. */
export const OMP_MANAGED = "// codeatlas-ui:managed v";

/** Where the module lives, relative to the project. */
export const OMP_HOOK_PATH = ".omp/hooks/post/codeatlas-ui.ts";

export const ompModule = (version: string): string => `${OMP_MANAGED}${version}
// Written by \`codeatlas-ui init --agents omp\`; the next run replaces this file. Your own hooks go in other files.
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Event = { toolName?: string; isError?: boolean; reason?: string };
type Ctx = { cwd?: string; sessionManager?: { getSessionId(): string } };
type Handler = (event: Event, ctx?: Ctx) => unknown;

const EDIT_TOOLS = new Set(["edit", "write", "ast_edit"]);

/** Runs the CLI of the project (or the pinned package through npx) and resolves to its stdout; a failed run says nothing. */
function check(cwd: string, args: string[]): Promise<string> {
	const local = join(cwd, "node_modules", ".bin", "codeatlas-ui");
	// Windows needs a shell for the .cmd shim, and the shell splits an unquoted path at spaces and \`&\`.
	const [command, argv] = existsSync(local)
		? [process.platform === "win32" ? \`"\${local}"\` : local, args]
		: ["npx", ["-y", "-p", "${PACKAGE}@${version}", "codeatlas-ui", ...args]];
	return new Promise((resolve) =>
		execFile(
			command,
			argv,
			{ cwd, encoding: "utf8", timeout: 60_000, shell: process.platform === "win32" },
			(error, stdout) => resolve(error ? "" : stdout.trim())
		)
	);
}

/** After a package upgrade without \`init\`, this file is older than the package: the start text says so. */
function staleNote(cwd: string): string {
	try {
		const file = join(cwd, "node_modules", "${PACKAGE}", "package.json");
		const installed = JSON.parse(readFileSync(file, "utf8")).version;
		return installed === "${version}"
			? ""
			: \`The codeatlas-ui omp hook was written by ${version} and the project has \${installed}: run \\\`codeatlas-ui init --agents omp --write\\\` to update it.\`;
	} catch {
		return "";
	}
}

/** The start text per session, until it is injected once; omp shares this module across sessions. */
const pending = new Map<string, string>();
const session = (ctx?: Ctx) => ctx?.sessionManager?.getSessionId() ?? "";
const cwdOf = (ctx?: Ctx) => ctx?.cwd ?? process.cwd();

export default function (pi: { on(event: string, handler: Handler): void }) {
	pi.on("session_start", async (_event, ctx) => {
		const text = [await check(cwdOf(ctx), ["check", "--emit", "omp-start"]), staleNote(cwdOf(ctx))]
			.filter(Boolean)
			.join("\\n\\n");
		if (text) pending.set(session(ctx), text);
	});
	pi.on("before_agent_start", (event, ctx) => {
		// A revived subagent's result is discarded: keep the text for its next real prompt.
		if (event.reason === "revive") return;
		const content = pending.get(session(ctx));
		if (!content) return;
		pending.delete(session(ctx));
		return { message: { customType: "codeatlas-ui", content, display: false } };
	});
	pi.on("tool_result", async (event, ctx) => {
		if (event.isError || !EDIT_TOOLS.has(event.toolName ?? "")) return;
		const text = await check(cwdOf(ctx), ["check", "--changed", "--emit", "omp"]);
		if (text) return { additionalContext: text };
	});
	pi.on("session_stop", async (_event, ctx) => {
		const text = await check(cwdOf(ctx), ["check", "--changed", "--emit", "omp-stop"]);
		if (text) return { continue: true, additionalContext: text };
	});
}
`;
