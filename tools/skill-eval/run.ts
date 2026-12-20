import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
	agentCommand,
	type ModelSpec,
	parseAgent,
	parseCodexRollout,
	scrub,
	unavailableReason,
	wrapPrompt,
} from "./agents.ts";
import { cleanEnv, exec } from "./exec.ts";
import { HOOKS_TRUSTED } from "./layer.ts";
import { fromAudit, fromCheck, measure, startVite } from "./measure.ts";
import { createProject, dropCodexHome, HarnessError, listFiles, makeCodexHome } from "./project.ts";
import {
	countSeverity,
	distinctFindings,
	runScore,
	scoreReview,
	statesFound,
	unmatchedDefects,
} from "./score.ts";
import type { Arm, Finding, RunResult, RunStatus, Task } from "./types.ts";

const TASKS_DIR = join(import.meta.dir, "tasks");
const DATA_LABEL = { pt: "Dados de exemplo:", en: "Sample data:" } as const;

/** Every session file under a Codex home, joined. */
function readRollouts(dir: string): string {
	if (!existsSync(dir)) return "";
	return [...new Bun.Glob("**/*.jsonl").scanSync(dir)]
		.map((f) => readFileSync(join(dir, f), "utf8"))
		.join("\n");
}

export function loadTasks(): Task[] {
	return [...new Bun.Glob("*.json").scanSync(TASKS_DIR)]
		.sort()
		.map((f) => JSON.parse(readFileSync(join(TASKS_DIR, f), "utf8")) as Task);
}

export const briefOf = (task: Task, lang: "pt" | "en") =>
	task.data ? `${task.brief[lang]}\n\n${DATA_LABEL[lang]}\n${task.data}` : task.brief[lang];

export interface RunCtx {
	task: Task;
	arm: Arm;
	/** Codex `with`: `hooks trusted` or `hooks untrusted` (see `layer.ts`). */
	variant?: string;
	spec: ModelSpec;
	rep: number;
	lang: "pt" | "en";
	tarball: string;
	/** `.cache/skill-eval/<label>`: raw artifacts of every run. */
	outDir: string;
	timeoutMs: number;
	maxUsd: number;
	/** Review tasks: findings of the seeded screen before the agent touched it. */
	baseline?: Finding[];
}

export const runId = (c: Pick<RunCtx, "task" | "arm" | "spec" | "rep" | "variant">) =>
	`${c.task.id}.${c.arm}${c.variant ? `-${c.variant.replace(/\s+/g, "-")}` : ""}.${c.spec.label.replace(/[^a-z0-9.-]/gi, "-")}.r${c.rep}`;

const seedDirOf = (t: Task) => (t.seed ? join(TASKS_DIR, "seeds", t.seed) : undefined);

/** Source of every changed `.svelte` file, for the states heuristic. */
const readSources = (root: string, files: string[]) =>
	files
		.filter((f) => f.endsWith(".svelte") && existsSync(join(root, f)))
		.map((f) => readFileSync(join(root, f), "utf8"))
		.join("\n");

/** One run: temp project, agent, build, serve, check, audit, score. The temp dirs are gone when it returns. */
export async function executeRun(c: RunCtx): Promise<RunResult> {
	const id = runId(c);
	const t0 = Date.now();
	// The real path: on macOS the temp dir is a symlink and the agent reports the resolved one.
	const root = realpathSync(mkdtempSync(join(tmpdir(), "ca-skill-eval-")));
	const codexHome = join(root, "..", `${root.split("/").at(-1)}-home`);
	const base: RunResult = {
		id,
		task: c.task.id,
		kind: c.task.kind,
		arm: c.arm,
		variant: c.variant,
		model: c.spec.label,
		rep: c.rep,
		lang: c.lang,
		status: "setup-failed",
		built: false,
		rendered: false,
		findings: [],
		errors: 0,
		warns: 0,
		score: 0,
		wallMs: { agent: 0, build: 0, audit: 0, total: 0 },
		usage: {},
		activity: {
			toolCalls: 0,
			skills: [],
			mcpCalls: 0,
			ranCheck: false,
			ranAudit: false,
			denied: 0,
		},
		transcript: [],
	};
	const runDir = join(c.outDir, "runs", id);
	try {
		try {
			await createProject({
				root,
				tarball: c.tarball,
				arm: c.arm,
				agent: c.spec.agent,
				seedDir: seedDirOf(c.task),
			});
		} catch (e) {
			return finish(base, { reason: (e as Error).message }, t0);
		}
		const withMcp = c.arm === "with";
		if (c.spec.agent === "codex") makeCodexHome(codexHome, c.spec, root);
		// The dev server the agent works against, run by the harness for the agent's whole run, in both arms (#1649).
		const dev = await startVite("dev", root, cleanEnv());
		if ("error" in dev) return finish(base, { status: "harness-failed", reason: dev.error }, t0);
		const { cmd, env } = agentCommand({
			spec: c.spec,
			root,
			prompt: wrapPrompt(briefOf(c.task, c.lang), dev.url),
			withMcp,
			hooksTrusted: c.variant === HOOKS_TRUSTED,
			home: codexHome,
			maxUsd: c.maxUsd,
		});
		let agent: Awaited<ReturnType<typeof exec>>;
		try {
			agent = await exec(cmd, { cwd: root, env: cleanEnv(env), timeoutMs: c.timeoutMs });
		} finally {
			dev.stop();
		}
		const parsed = parseAgent(c.spec, agent.stdout);
		// The hooks exist only in the `with` arm. Claude's stream carries their events; Codex's does not, so what
		// reached the model is read from its session record before the temp home goes.
		if (!withMcp) parsed.activity.hooks = undefined;
		else {
			if (c.spec.agent === "codex")
				parsed.activity.hooks = parseCodexRollout(readRollouts(join(codexHome, ".codex/sessions")));
			if (parsed.activity.hooks)
				parsed.activity.hooks.baselineWritten = existsSync(
					join(root, ".codeatlas/check-baseline.json")
				);
		}
		// An agent that never worked measures the account, not the model (#1634): no build, no audit, and the caller
		// keeps it out of the results so a later invocation runs it again.
		const unavailable = unavailableReason(parsed);
		if (unavailable)
			return {
				...base,
				status: "agent-unavailable",
				reason: unavailable,
				built: false,
				rendered: false,
				findings: [],
				errors: 0,
				warns: 0,
				score: 0,
				wallMs: { agent: agent.ms, build: 0, audit: 0, total: agent.ms },
				usage: parsed.usage,
				activity: parsed.activity,
				transcript: [],
			};
		let status: RunStatus = "ok";
		let reason: string | undefined;
		if (agent.timedOut) {
			status = "timeout";
			reason = `agent still running after ${Math.round(c.timeoutMs / 60000)} min`;
		} else if (agent.code !== 0 || parsed.error) {
			status = "agent-failed";
			reason =
				parsed.error ??
				`agent exited ${agent.code}: ${agent.stderr.trim().split("\n").slice(-2).join(" | ").slice(0, 200)}`;
		}

		const seeded = c.task.seed
			? listFiles(join(seedDirOf(c.task) as string)).map((f) => `src/${f}`)
			: [];
		const m = await measure({ root, routes: c.task.routes, extraFiles: seeded });
		if (m.harnessError)
			return finish(base, { status: "harness-failed", reason: m.harnessError }, t0);
		const { errors, warns } = countSeverity(m.findings);
		const review =
			c.task.kind === "review" && c.task.answerKey && c.baseline && m.rendered
				? scoreReview(c.task.answerKey, c.baseline, m.findings)
				: undefined;
		const changed = m.checked.length ? m.checked : [];
		const result: RunResult = {
			...base,
			status: !m.built ? "build-failed" : !m.rendered ? "render-failed" : status,
			reason: !m.built || !m.rendered ? m.reason : reason,
			built: m.built,
			rendered: m.rendered,
			findings: m.findings,
			errors,
			warns,
			review,
			statesCovered: c.task.states.length
				? { required: c.task.states.length, found: statesFound(c.task, readSources(root, changed)) }
				: undefined,
			score: runScore({ rendered: m.rendered, errors, warns, review }),
			wallMs: { agent: agent.ms, build: m.buildMs, audit: m.auditMs, total: 0 },
			usage: parsed.usage,
			activity: parsed.activity,
			transcript: parsed.transcript.map((l) => scrub(l, homedir(), root)),
		};
		// Raw artifacts: the generated sources, the check and audit JSON; no environment, no home paths.
		mkdirSync(runDir, { recursive: true });
		cpSync(join(root, "src"), join(runDir, "src"), { recursive: true });
		writeFileSync(join(runDir, "check.json"), JSON.stringify(m.checkJson ?? null, null, 1));
		writeFileSync(
			join(runDir, "audit.json"),
			scrub(JSON.stringify(m.auditJson ?? null, null, 1), homedir(), root)
		);
		return finish(result, {}, t0);
	} finally {
		const warning = c.spec.agent === "codex" ? dropCodexHome(codexHome) : undefined;
		if (warning) console.warn(`! ${warning}`);
		rmSync(root, { recursive: true, force: true });
	}
}

function finish(r: RunResult, over: Partial<RunResult>, t0: number): RunResult {
	const out = { ...r, ...over, wallMs: { ...r.wallMs, total: Date.now() - t0 } };
	return out;
}

/** Findings of a review task's seeded screen before any agent: the answer key must be visible in them. */
export async function seedBaseline(
	task: Task,
	tarball: string,
	outDir: string
): Promise<Finding[]> {
	const cache = join(outDir, "baselines", `${task.id}.json`);
	if (existsSync(cache)) return JSON.parse(readFileSync(cache, "utf8")) as Finding[];
	const root = mkdtempSync(join(tmpdir(), "ca-skill-eval-base-"));
	try {
		await createProject({
			root,
			tarball,
			arm: "without",
			agent: "claude",
			seedDir: seedDirOf(task),
		});
		const seeded = listFiles(join(seedDirOf(task) as string)).map((f) => `src/${f}`);
		const m = await measure({ root, routes: task.routes, extraFiles: seeded });
		if (!m.rendered) throw new HarnessError(`seed of ${task.id} does not render: ${m.reason}`);
		const bad = unmatchedDefects(task.answerKey ?? [], m.findings);
		if (bad.length)
			throw new HarnessError(
				`answer key of ${task.id} lists defects no detector reports on the seed: ${bad.join(", ")}`
			);
		mkdirSync(join(outDir, "baselines"), { recursive: true });
		writeFileSync(cache, JSON.stringify(m.findings, null, 1));
		return m.findings;
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

/**
 * A saved run measured again from its raw artifacts (`check.json`, `audit.json`): what `--report-only` does, so a
 * change to how findings are counted applies to every run of an evaluation without running an agent again.
 */
export function rescore(r: RunResult, task: Task, runDir: string, baseline?: Finding[]): RunResult {
	if (!r.rendered) return r;
	const read = (f: string) => {
		try {
			return JSON.parse(readFileSync(join(runDir, f), "utf8"));
		} catch {
			return null;
		}
	};
	const check = read("check.json") as { findings?: Parameters<typeof fromCheck>[0] } | null;
	const audit = read("audit.json") as { findings?: Parameters<typeof fromAudit>[0] } | null;
	if (!audit) return r;
	const findings = distinctFindings([
		...fromCheck(check?.findings ?? []),
		...fromAudit(audit.findings ?? []),
	]);
	const { errors, warns } = countSeverity(findings);
	const review =
		task.kind === "review" && task.answerKey && baseline
			? scoreReview(task.answerKey, baseline, findings)
			: undefined;
	return {
		...r,
		findings,
		errors,
		warns,
		review,
		score: runScore({ rendered: true, errors, warns, review }),
	};
}

/** The seeded screens' findings measured again (the counting rule changed): drops the cached ones first. */
export async function refreshBaseline(task: Task, tarball: string, outDir: string) {
	rmSync(join(outDir, "baselines", `${task.id}.json`), { force: true });
	return seedBaseline(task, tarball, outDir);
}

/** Stops a model after `limit` unavailable runs in a row (an exhausted quota stays exhausted); see #1634. */
export class ModelGate {
	private readonly streak = new Map<string, number>();
	constructor(readonly limit: number) {}
	record(model: string, unavailable: boolean): void {
		this.streak.set(model, unavailable ? (this.streak.get(model) ?? 0) + 1 : 0);
	}
	blocked(model: string): boolean {
		return (this.streak.get(model) ?? 0) >= this.limit;
	}
}
