/**
 * Running a command from the repo tooling: one helper instead of a spawn wrapper per script (#1910). No shell is
 * involved, so a command behaves the same on Windows, macOS and Linux.
 */
import { spawnSync } from "node:child_process";

export interface RunOptions {
	cwd?: string;
	/** Added to `process.env`. */
	env?: Record<string, string | undefined>;
	/** Exit with the command's output when it fails (default `true`). */
	check?: boolean;
	/** Stream stdout and stderr to the terminal instead of capturing them. */
	inherit?: boolean;
}

export interface RunResult {
	ok: boolean;
	code: number;
	/** stdout without its trailing newline. */
	out: string;
	err: string;
}

export function die(message: string): never {
	console.error(message);
	process.exit(1);
}

export function run(cmd: string, args: string[], opts: RunOptions = {}): RunResult {
	const r = spawnSync(cmd, args, {
		cwd: opts.cwd,
		encoding: "utf8",
		maxBuffer: 64 * 1024 * 1024,
		stdio: opts.inherit ? "inherit" : "pipe",
		env: { ...process.env, ...opts.env },
	});
	const result = {
		ok: r.status === 0,
		code: r.status ?? 1,
		// trimEnd, not trim: the first `git status --porcelain` line starts with a space (" M path"), and trimming it
		// shifted `slice(3)` one character into the path (".agents/…" became "agents/…").
		out: (r.stdout ?? "").trimEnd(),
		err: r.stderr ?? "",
	};
	if ((opts.check ?? true) && !result.ok)
		die(`${cmd} ${args.join(" ")} failed (${result.code})\n${r.stdout ?? ""}${result.err}`);
	return result;
}

/** `git` stdout; never exits (a git that fails prints nothing on stdout). */
export const git = (args: string[], cwd?: string): string =>
	run("git", args, { cwd, check: false }).out;

export const lines = (text: string): string[] => text.split("\n").filter(Boolean);
