/**
 * The omp hook. omp does not run shell hooks from a settings file: a hook is a module in `.omp/hooks/post/` that
 * registers handlers with `pi.on(...)`. This one runs the same `codeatlas-ui check --emit omp` as every other agent
 * and returns what it prints as `additionalContext` of the `tool_result` (omp delivers it outside the tool output,
 * before the next request) and records the baseline at `session_start`. omp documents no hook that fires before the
 * agent stops, so there is none. The file is ours as a whole: it starts with `MANAGED` and is rewritten when stale.
 * The module imports nothing from omp, so it type-checks and loads without its packages.
 */
import { PACKAGE } from "./hooks.ts";

/** The first characters of the file; the rest of the line is the version. */
export const OMP_MANAGED = "// codeatlas-ui:managed v";

/** Where the module lives, relative to the project. */
export const OMP_HOOK_PATH = ".omp/hooks/post/codeatlas-ui.ts";

export const ompModule = (version: string): string => `${OMP_MANAGED}${version}
// Written by \`codeatlas-ui init --agents omp\`; the next run replaces this file. Your own hooks go in other files.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

type Handler = (event: { toolName?: string; isError?: boolean }, ctx?: { cwd?: string }) => unknown;

const EDIT_TOOLS = new Set(["edit", "write", "ast_edit"]);

/** Runs the CLI of the project (or the pinned package through npx) and returns its stdout; a failed run says nothing. */
function check(cwd: string, args: string[]): string {
	const local = join(cwd, "node_modules", ".bin", "codeatlas-ui");
	const [command, argv] = existsSync(local)
		? [local, args]
		: ["npx", ["-y", "-p", "${PACKAGE}@${version}", "codeatlas-ui", ...args]];
	try {
		return execFileSync(command, argv, {
			cwd,
			encoding: "utf8",
			timeout: 60_000,
			stdio: ["ignore", "pipe", "ignore"],
			shell: process.platform === "win32",
		});
	} catch {
		return "";
	}
}

export default function (pi: { on(event: string, handler: Handler): void }) {
	pi.on("session_start", (_event, ctx) => {
		check(ctx?.cwd ?? process.cwd(), ["check", "--baseline"]);
	});
	pi.on("tool_result", (event, ctx) => {
		if (event.isError || !EDIT_TOOLS.has(event.toolName ?? "")) return;
		const text = check(ctx?.cwd ?? process.cwd(), ["check", "--changed", "--emit", "omp"]).trim();
		if (text) return { additionalContext: text };
	});
}
`;
