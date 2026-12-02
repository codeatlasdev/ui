// Skill evaluation harness (#1587, ADR 0004 §5). The same tasks with and without the `codeatlas-ui` skill and
// MCP, on 2 or more models and several repetitions, scored by `codeatlas-ui check` and `audit` after the run.
//
//   bun scripts/skill-eval/cli.ts --label baseline --models claude:sonnet,codex --reps 2
//   bun scripts/skill-eval/cli.ts --compare docs/ax-eval/old.json docs/ax-eval/new.json
//
// Not a gate of `validate` or CI: a run costs agent time and tokens. Docs: docs/ax-eval/README.md.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { arch, cpus, loadavg, platform } from "node:os";
import { join } from "node:path";
import { codexDefaults, parseModel } from "./agents.ts";
import { aggregate, pairedDifferences } from "./aggregate.ts";
import { compareReports, renderComparison } from "./compare.ts";
import { cleanEnv, exec } from "./exec.ts";
import { assertCanWrite } from "./guard.ts";
import { variantsOf } from "./layer.ts";
import { HarnessError, PKG, packLibrary } from "./project.ts";
import { renderReport } from "./report.ts";
import {
	executeRun,
	loadTasks,
	ModelGate,
	refreshBaseline,
	rescore,
	runId,
	seedBaseline,
} from "./run.ts";
import type { Arm, Finding, Report, RunResult, Task } from "./types.ts";

const REPO = join(import.meta.dir, "../..");

function parseArgs(argv: string[]) {
	const flags = new Map<string, string>();
	const rest: string[] = [];
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a.startsWith("--")) {
			const [k, v] = a.slice(2).split("=");
			if (v !== undefined) flags.set(k, v);
			else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) flags.set(k, argv[++i]);
			else flags.set(k, "true");
		} else rest.push(a);
	}
	return { flags, rest };
}

const USAGE = `usage: bun scripts/skill-eval/cli.ts [options]
  --label <name>        name of the run (default: run); raw artifacts in .cache/skill-eval/<label>/
  --tasks <ids>         comma separated (default: all in scripts/skill-eval/tasks)
  --models <list>       claude:<model>, codex[:<model>] (default: claude:sonnet,codex)
  --arms <list>         without,with (default: both)
  --reps <n>            repetitions per cell (default: 2; the ADR gate needs 5)
  --langs <list>        pt,en: brief language, alternating by repetition (default: pt,en)
  --budget <n>          at most n runs (default: no cap); the plan is ordered so a cut keeps pairs
  --concurrency <n>     runs at once (default: 2)
  --timeout <min>       wall time per agent run (default: 20)
  --max-usd <n>         per-run spend cap passed to claude (default: 6)
  --max-load <n>        wait to start a run while the 1-minute load is above this (default: 12)
  --variant <text>      what this evaluation is a version of, shown in the report title
  --overwrite           replace an existing docs/ax-eval/<date>-<label> report (never by default)
  --dry-run             print the plan and exit
  --report-only         rebuild the report from the saved runs of --label, counting their raw check/audit JSON again
  --compare <old> <new> compare two reports: did a skill change make it worse (exit 2 when worse)`;

async function version(cmd: string[]): Promise<string> {
	const r = await exec(cmd, { cwd: REPO, env: cleanEnv(), timeoutMs: 20_000 });
	return (
		r.stdout
			.trim()
			.split("\n")[0]
			.replace(/^[a-z-]+\s+/i, "") || "unknown"
	);
}

async function main() {
	const { flags, rest } = parseArgs(process.argv.slice(2));
	if (flags.has("help")) return console.log(USAGE);

	if (flags.has("compare")) {
		const files = [flags.get("compare") as string, ...rest].filter((f) => f !== "true");
		if (files.length !== 2)
			throw new HarnessError("--compare needs two report JSON files: old then new");
		const [oldR, newR] = files.map((f) => JSON.parse(readFileSync(f, "utf8")) as Report);
		const c = compareReports(oldR, newR);
		console.log(renderComparison(c));
		process.exit(c.verdict === "worse" ? 2 : 0);
	}

	const label = flags.get("label") ?? "run";
	const outDir = join(REPO, ".cache/skill-eval", label);
	const all = loadTasks();
	const taskIds = flags.get("tasks")?.split(",") ?? all.map((t) => t.id);
	const tasks = taskIds.map((id) => {
		const t = all.find((x) => x.id === id);
		if (!t) throw new HarnessError(`unknown task "${id}" (${all.map((x) => x.id).join(", ")})`);
		return t;
	});
	let codexDefault: ReturnType<typeof codexDefaults>;
	try {
		codexDefault = codexDefaults(
			readFileSync(join(process.env.HOME ?? "", ".codex/config.toml"), "utf8")
		);
	} catch {
		codexDefault = undefined;
	}
	const specs = (flags.get("models") ?? "claude:sonnet,codex")
		.split(",")
		.map((m) => parseModel(m, codexDefault));
	const arms = (flags.get("arms") ?? "without,with").split(",") as Arm[];
	const reps = Number(flags.get("reps") ?? 2);
	const langs = (flags.get("langs") ?? "pt,en").split(",") as ("pt" | "en")[];
	const budget = flags.has("budget") ? Number(flags.get("budget")) : Number.POSITIVE_INFINITY;
	const concurrency = Number(flags.get("concurrency") ?? 2);
	const timeoutMs = Number(flags.get("timeout") ?? 20) * 60_000;
	const maxUsd = Number(flags.get("max-usd") ?? 6);
	const maxLoad = Number(flags.get("max-load") ?? 12);
	const variant = flags.get("variant");

	// Rep-major order: a cut by --budget keeps whole pairs (with next to without) and whole repetitions.
	const plan = [];
	for (let rep = 1; rep <= reps; rep++)
		for (const task of tasks)
			for (const spec of specs)
				for (const arm of arms)
					for (const variant of variantsOf(spec.agent, arm))
						plan.push({ task, spec, arm, variant, rep, lang: langs[(rep - 1) % langs.length] });
	const runs = plan.slice(0, budget);
	console.log(
		`${runs.length} runs of ${plan.length} planned (${tasks.length} tasks × ${specs.length} models × ${arms.length} arms × ${reps} reps), concurrency ${concurrency}`
	);
	if (flags.has("dry-run")) {
		for (const r of runs) console.log(`  ${runId(r)} (${r.lang})`);
		return;
	}

	const resultsDir = join(outDir, "runs");
	mkdirSync(resultsDir, { recursive: true });
	const saved = (id: string): RunResult | undefined => {
		const f = join(resultsDir, id, "result.json");
		return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as RunResult) : undefined;
	};

	if (!flags.has("report-only")) {
		const tarballDir = join(outDir, "pkg");
		rmSync(tarballDir, { recursive: true, force: true });
		const tarball = await packLibrary(tarballDir);
		const baselines = new Map<string, Finding[]>();
		for (const t of tasks.filter((x) => x.kind === "review"))
			baselines.set(t.id, await seedBaseline(t, tarball, outDir));

		let next = 0;
		// A model whose agent never works twice in a row (usage limit, auth) is stopped; its runs stay unsaved, so the
		// same command resumes them once the account works again (#1634).
		const gate = new ModelGate(2);
		const worker = async () => {
			while (next < runs.length) {
				const r = runs[next++];
				const id = runId(r);
				if (saved(id)) {
					console.log(`skip ${id} (saved)`);
					continue;
				}
				if (gate.blocked(r.spec.label)) {
					console.log(`skip ${id} (${r.spec.label} unavailable: rerun the same command later)`);
					continue;
				}
				for (let waited = 0; loadavg()[0] > maxLoad && waited < 600; waited += 15)
					await Bun.sleep(15_000);
				console.log(`start ${id} (${r.lang}); load ${loadavg()[0].toFixed(1)}`);
				let res: RunResult;
				try {
					res = await executeRun({
						...r,
						tarball,
						outDir,
						timeoutMs,
						maxUsd,
						baseline: baselines.get(r.task.id),
					});
				} catch (e) {
					console.error(`! ${id}: ${(e as Error).message}`);
					continue;
				}
				mkdirSync(join(resultsDir, id), { recursive: true });
				gate.record(r.spec.label, res.status === "agent-unavailable");
				if (res.status === "agent-unavailable" || res.status === "harness-failed") {
					// never `result.json`: not a result, and a later invocation runs it again
					writeFileSync(join(resultsDir, id, `${res.status}.json`), JSON.stringify(res, null, 1));
					console.log(`${res.status} ${id}: ${res.reason}`);
					continue;
				}
				writeFileSync(join(resultsDir, id, "result.json"), JSON.stringify(res, null, 1));
				console.log(
					`done  ${id}: ${res.status}, errors ${res.errors}, warns ${res.warns}, score ${res.score}, ${Math.round(res.wallMs.total / 1000)} s`
				);
			}
		};
		await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
	}

	let results = runs.map((r) => saved(runId(r))).filter((x): x is RunResult => !!x);
	if (flags.has("report-only")) {
		const tarballDir = join(outDir, "pkg");
		const tarball = join(tarballDir, readdirSync(tarballDir)[0]);
		const baselines = new Map<string, Finding[]>();
		for (const t of tasks.filter((x) => x.kind === "review"))
			baselines.set(t.id, await refreshBaseline(t, tarball, outDir));
		results = results.map((r) =>
			rescore(
				r,
				tasks.find((t) => t.id === r.task) as Task,
				join(resultsDir, r.id),
				baselines.get(r.task)
			)
		);
	}
	if (!results.length) throw new HarnessError("no run finished: nothing to report");
	const commit = (
		await exec(["git", "rev-parse", "--short", "HEAD"], {
			cwd: REPO,
			env: cleanEnv(),
			timeoutMs: 10_000,
		})
	).stdout.trim();
	const dirty = (
		await exec(["git", "status", "--porcelain", "--", "packages/ui/src", ".agents"], {
			cwd: REPO,
			env: cleanEnv(),
			timeoutMs: 10_000,
		})
	).stdout.trim();
	const now = new Date();
	const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
	const report: Report = {
		version: 1,
		conditions: {
			date,
			label,
			variant,
			commit: dirty ? `${commit}+dirty` : commit,
			cliVersions: {
				claude: await version(["claude", "--version"]),
				codex: await version(["codex", "--version"]),
				bun: Bun.version,
				"@codeatlasdev/ui": JSON.parse(readFileSync(join(PKG, "package.json"), "utf8")).version,
			},
			models: specs.map((s) => s.label),
			arms,
			tasks: tasks.map((t) => t.id),
			reps,
			langs,
			agentLayer:
				"`codeatlas-ui init --agents <claude|codex> --write` of the local build (skills, hooks, MCP entry pointed at that build)",
			concurrency,
			timeoutMs,
			machine: `${platform()} ${arch()}, ${cpus().length} cores`,
			notes: [
				`runs: ${results.length} of ${plan.length} planned${runs.length < plan.length ? " (cut by --budget)" : ""}`,
				...unavailableNote(runs.map(runId), resultsDir),
				"both arms run their shell in an OS sandbox and may install dependencies and start a dev server inside the temp project (claude: Claude Code's sandbox, auto-allowed, no unsandboxed retry, network to the npm registry and local ports; codex: `workspace-write` with network), as an agent on a real app can (#1634, #1644)",
				"the harness runs the app's dev server for the agent's whole run, in both arms, and tells the agent its URL in the same words (#1649)",
				"audit with its tap check (the v0 baseline ran with `--no-tap`, before #1620); findings counted once per element of a visit, so the random ids of components do not multiply them; every run re-counted from its saved raw check/audit JSON (`--report-only`)",
				'codex `with` has two named variants, reported apart: `with (hooks trusted)` = the state after the one-time `/hooks` trust that `init --agents codex` asks for, simulated with `--dangerously-bypass-hook-trust` because Codex has no non-interactive trust command (trust is `[hooks.state."<file>:<event>:<group>:<handler>"] trusted_hash` in `config.toml`, the hash is undocumented); `with (hooks untrusted)` = no flag, what a user who skipped `/hooks` gets: the skill and the MCP server with the hooks silently skipped. The sandbox stays `workspace-write`; claude has one `with` (its project hooks load with `--setting-sources project`, no trust gate)',
				"codex runs with a temporary HOME: the user's own skills (`~/.agents/skills`) and config are not visible to either arm",
				...(codexDefault
					? [
							`codex default model read from the user's config: ${codexDefault.model}${codexDefault.effort ? `, effort ${codexDefault.effort}` : ""}`,
						]
					: []),
			],
		},
		results,
		cells: aggregate(results),
		pairs: pairedDifferences(results),
	};
	const docs = join(REPO, "docs/ax-eval");
	const base = join(docs, `${date}-${label}`);
	assertCanWrite({
		label,
		labelGiven: flags.has("label"),
		overwrite: flags.has("overwrite"),
		exists: existsSync(`${base}.json`) || existsSync(`${base}.md`),
	});
	mkdirSync(docs, { recursive: true });
	writeFileSync(`${base}.json`, `${JSON.stringify(report, null, 1)}\n`);
	writeFileSync(`${base}.md`, renderReport(report));
	console.log(`report: ${base}.md`);
}

main().catch((e) => {
	console.error(e instanceof HarnessError ? `skill-eval: ${e.message}` : e);
	process.exit(1);
});

/**
 * The planned runs that are not results (`agent-unavailable.json`, #1634; `harness-failed.json`, #1649): the report
 * names them and why, instead of scoring them.
 */
function unavailableNote(ids: string[], resultsDir: string): string[] {
	return (["agent-unavailable", "harness-failed"] as const).flatMap((kind) => {
		const missing = ids.filter(
			(id) =>
				!existsSync(join(resultsDir, id, "result.json")) &&
				existsSync(join(resultsDir, id, `${kind}.json`))
		);
		if (!missing.length) return [];
		const { reason } = JSON.parse(
			readFileSync(join(resultsDir, missing[0], `${kind}.json`), "utf8")
		) as RunResult;
		const what =
			kind === "agent-unavailable"
				? "the agent was unavailable"
				: "the harness could not serve the app";
		return [
			`not run, ${what} (${reason}): ${missing.length} runs, excluded from every table and from the gate: ${missing.join(", ")}`,
		];
	});
}
