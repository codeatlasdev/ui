import { createServer } from "node:net";
import { join } from "node:path";
import { cleanEnv, exec, startDetached } from "./exec.ts";
import { changedFiles } from "./project.ts";
import { distinctFindings } from "./score.ts";
import type { Finding } from "./types.ts";

// What is measured on a project after the agent: build, serve, `codeatlas-ui audit` on the routes and
// `codeatlas-ui check` on the files that changed (plus the seeded ones). Used for a run and for the baseline
// of a review task, so both are measured the same way.
//
// The audit runs with its tap check: since #1620 a button that navigates no longer unrenders the page, so
// `focus-after-tap` is measured like every other rule (the v0 baseline ran with `--no-tap`).

export interface Measured {
	/** The harness could not measure (a preview that never started): not a result of the model (#1649). */
	harnessError?: string;
	built: boolean;
	/** Every audited route rendered. */
	rendered: boolean;
	reason?: string;
	findings: Finding[];
	buildMs: number;
	auditMs: number;
	checkJson?: unknown;
	auditJson?: unknown;
	/** Files that were checked. */
	checked: string[];
}

/**
 * The line of a failed command that says why: the first error line, else the last one. An error line that ends in a
 * colon announces its cause on the next line (`error when starting preview server:` then `Error: Port … in use`),
 * so that line is kept with it (#1649).
 */
export function why(output: string): string {
	const lines = output
		.split("\n")
		.map((l) => l.trim())
		.filter(Boolean);
	const at = lines.findIndex(
		(l) =>
			/^(error|Error|\[[A-Z_]+\]|✗|\[vite|.*Rolldown failed|.*is not exported|.*Cannot find)/.test(
				l
			) && !/^error during build/.test(l)
	);
	const hit =
		at < 0
			? undefined
			: lines[at].endsWith(":") && lines[at + 1]
				? `${lines[at]} ${lines[at + 1]}`
				: lines[at];
	return (hit ?? lines.at(-1) ?? "no output").slice(0, 300);
}

const freePort = () =>
	new Promise<number>((resolve, reject) => {
		const s = createServer();
		s.listen(0, "127.0.0.1", () => {
			const port = (s.address() as { port: number }).port;
			s.close(() => resolve(port));
		});
		s.on("error", reject);
	});

/**
 * Runs `attempt` on a fresh free port until it reports a start, at most `tries` times: a port can be taken between
 * the probe and the bind (another run's server, a dev server an agent left behind). The port that started, or
 * `undefined`.
 */
export async function onFreePort(
	attempt: (port: number) => Promise<boolean>,
	tries: number
): Promise<number | undefined> {
	for (let i = 0; i < tries; i++) {
		const port = await freePort();
		if (await attempt(port)) return port;
	}
	return undefined;
}

async function waitFor(url: string, ms: number): Promise<boolean> {
	const end = Date.now() + ms;
	while (Date.now() < end) {
		try {
			// Any answer means the server is up; a page that errors is the audit's to report.
			await fetch(url, { signal: AbortSignal.timeout(2000) });
			return true;
		} catch {
			// not up yet
		}
		await Bun.sleep(300);
	}
	return false;
}

/** A vite server (`dev` for the agent, `preview` for the audit) on a free port, retried; its whole log on failure. */
export async function startVite(
	mode: "dev" | "preview",
	root: string,
	env: Record<string, string>
): Promise<{ url: string; stop: () => void } | { error: string }> {
	let server: ReturnType<typeof startDetached> | undefined;
	const logs: string[] = [];
	const port = await onFreePort(async (p) => {
		server = startDetached(
			["node_modules/.bin/vite", mode, "--port", String(p), "--strictPort", "--host", "127.0.0.1"],
			{ cwd: root, env }
		);
		if (await waitFor(`http://127.0.0.1:${p}`, mode === "dev" ? 60_000 : 45_000)) return true;
		logs.push(why(server.log()));
		server.stop();
		return false;
	}, 3);
	if (port === undefined || !server) return { error: `${mode} did not start: ${logs.join(" | ")}` };
	const s = server;
	return { url: `http://127.0.0.1:${port}`, stop: () => s.stop() };
}

interface CheckFindingJson {
	rule: string;
	severity: "error" | "warn";
	measured: string;
	source: { file: string; line: number };
}
interface AuditFindingJson {
	rule: string;
	severity: "error" | "warn";
	measured: string;
	route: string;
	selector?: string;
	owner?: "app" | "library" | "unknown";
	viewport: { width: number };
	scheme: string;
}
interface AuditJson {
	routes: { route: string; rendered: boolean; reason?: string | null }[];
	findings: AuditFindingJson[];
}

export const fromCheck = (rows: CheckFindingJson[]): Finding[] =>
	rows.map((f) => ({
		rule: f.rule,
		severity: f.severity,
		source: "check",
		where: f.source.file,
		line: f.source.line,
		measured: f.measured,
	}));

export const fromAudit = (rows: AuditFindingJson[]): Finding[] =>
	rows.map((f) => ({
		rule: f.rule,
		severity: f.severity,
		source: "audit",
		where: f.route,
		selector: f.selector ?? undefined,
		measured: f.measured,
		owner: f.owner ?? undefined,
		viewport: f.viewport.width,
		scheme: f.scheme,
	}));

const parseJson = <T>(text: string): T | undefined => {
	const start = text.indexOf("{");
	if (start < 0) return undefined;
	try {
		return JSON.parse(text.slice(start)) as T;
	} catch {
		return undefined;
	}
};

export async function measure(opts: {
	root: string;
	routes: string[];
	/** Files to check besides the changed ones (the seeded screen of a review task). */
	extraFiles?: string[];
	buildTimeoutMs?: number;
	auditTimeoutMs?: number;
}): Promise<Measured> {
	const { root } = opts;
	const env = cleanEnv();
	const out: Measured = {
		built: false,
		rendered: false,
		findings: [],
		buildMs: 0,
		auditMs: 0,
		checked: [],
	};
	const build = await exec(["bun", "run", "build"], {
		cwd: root,
		env,
		timeoutMs: opts.buildTimeoutMs ?? 300_000,
	});
	out.buildMs = build.ms;
	if (build.code !== 0) {
		out.reason = `build exited ${build.code}${build.timedOut ? " (timeout)" : ""}: ${why(build.stderr + build.stdout)}`;
		return out;
	}
	out.built = true;

	const changed = (await changedFiles(root)).filter((f) => f.endsWith(".svelte"));
	const files = [...new Set([...changed, ...(opts.extraFiles ?? [])])].filter((f) =>
		f.endsWith(".svelte")
	);
	const all: Finding[] = [];
	if (files.length) {
		const c = await exec(
			["node_modules/.bin/codeatlas-ui", "check", ...files, "--format", "json"],
			{ cwd: root, env, timeoutMs: 120_000 }
		);
		const json = parseJson<{ findings: CheckFindingJson[] }>(c.stdout);
		out.checkJson = json;
		out.checked = files;
		if (json) all.push(...fromCheck(json.findings));
		else out.reason = `check could not run (exit ${c.code}): ${c.stderr.trim().slice(0, 200)}`;
	}

	const server = await startVite("preview", root, env);
	if ("error" in server) {
		// The build passed: a preview that does not start after 3 ports is the harness's, not the model's (#1649).
		out.harnessError = server.error;
		out.reason = server.error;
		return out;
	}
	const { url } = server;
	try {
		const a = await exec(
			[
				"node_modules/.bin/codeatlas-ui",
				"audit",
				url,
				...opts.routes,
				"--format",
				"json",
				"--out",
				join(root, ".audit"),
			],
			{ cwd: root, env, timeoutMs: opts.auditTimeoutMs ?? 420_000 }
		);
		out.auditMs = a.ms;
		const json = parseJson<AuditJson>(a.stdout);
		out.auditJson = json;
		if (!json) {
			out.reason = `audit gave no report (exit ${a.code}${a.timedOut ? ", timeout" : ""}): ${a.stderr.trim().slice(-200)}`;
			return out;
		}
		const bad = json.routes.filter((r) => !r.rendered);
		if (bad.length) {
			out.reason = `did not render: ${bad.map((r) => `${r.route} (${r.reason ?? "?"})`).join(", ")}`;
			return out;
		}
		out.rendered = true;
		all.push(...fromAudit(json.findings));
	} finally {
		server.stop();
	}
	out.findings = distinctFindings(all);
	return out;
}
