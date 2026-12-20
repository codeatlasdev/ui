import { type ChildProcess, spawn } from "node:child_process";

// Process helpers of the harness. Every child is started in its own process group, so a timeout or the end of
// a run kills exactly what the run started (the agent, a `vite preview` it left behind) and nothing else.

/** Environment an agent or a tool of a run sees: no tokens, no CI secrets, only what a CLI needs to start. */
const ENV_KEEP = ["PATH", "HOME", "USER", "LOGNAME", "SHELL", "TMPDIR", "LANG", "LC_ALL", "TERM"];

export function cleanEnv(extra: Record<string, string> = {}): Record<string, string> {
	const env: Record<string, string> = { NO_COLOR: "1", CI: "1" };
	for (const k of ENV_KEEP) if (process.env[k] !== undefined) env[k] = process.env[k] as string;
	return { ...env, ...extra };
}

export interface ExecResult {
	code: number | null;
	stdout: string;
	stderr: string;
	timedOut: boolean;
	ms: number;
}

const MAX_BYTES = 40 * 1024 * 1024;

function killGroup(child: ChildProcess, signal: NodeJS.Signals) {
	if (child.pid === undefined) return;
	try {
		process.kill(-child.pid, signal);
	} catch {
		// Already gone.
	}
}

/** Run `cmd` to completion, or kill its group after `timeoutMs`. Output is capped, never unbounded. */
export function exec(
	cmd: string[],
	opts: { cwd: string; env: Record<string, string>; timeoutMs: number; stdin?: string }
): Promise<ExecResult> {
	const start = Date.now();
	return new Promise((resolve) => {
		const child = spawn(cmd[0], cmd.slice(1), {
			cwd: opts.cwd,
			env: opts.env,
			detached: true,
			stdio: [opts.stdin === undefined ? "ignore" : "pipe", "pipe", "pipe"],
		});
		let stdout = "";
		let stderr = "";
		let timedOut = false;
		const take = (cur: string, chunk: Buffer) =>
			cur.length < MAX_BYTES ? cur + chunk.toString("utf8") : cur;
		child.stdout?.on("data", (c: Buffer) => {
			stdout = take(stdout, c);
		});
		child.stderr?.on("data", (c: Buffer) => {
			stderr = take(stderr, c);
		});
		if (opts.stdin !== undefined) child.stdin?.end(opts.stdin);
		const timer = setTimeout(() => {
			timedOut = true;
			killGroup(child, "SIGTERM");
			setTimeout(() => killGroup(child, "SIGKILL"), 5000).unref();
		}, opts.timeoutMs);
		const done = (code: number | null) => {
			clearTimeout(timer);
			killGroup(child, "SIGKILL"); // whatever the command left running in its group
			resolve({ code, stdout, stderr, timedOut, ms: Date.now() - start });
		};
		child.on("error", (e) => {
			stderr += String(e);
			done(null);
		});
		child.on("close", (code) => done(code));
	});
}

/** A long-lived child (the preview server). `stop()` kills its group. */
export function startDetached(cmd: string[], opts: { cwd: string; env: Record<string, string> }) {
	const child = spawn(cmd[0], cmd.slice(1), {
		cwd: opts.cwd,
		env: opts.env,
		detached: true,
		stdio: ["ignore", "pipe", "pipe"],
	});
	let log = "";
	for (const s of [child.stdout, child.stderr])
		s?.on("data", (c: Buffer) => {
			if (log.length < 200_000) log += c.toString("utf8");
		});
	return {
		log: () => log,
		stop: () => killGroup(child, "SIGKILL"),
	};
}
