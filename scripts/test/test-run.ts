#!/usr/bin/env bun
/**
 * Runs a test command under a wall-time budget, so slowness fails like any other regression.
 *
 *   bun scripts/test/test-run.ts [--budget=<name>] <command> [args...]
 *
 * `--budget=<name>` (BUDGETS below, the one place they live): a run over its budget FAILS and prints the 10 slowest
 * test files (`scripts/test/unit-tests.ts`, the one entry to `bun test`, appends `{name, ms}` lines to `CA_TEST_TIMINGS`).
 * A budget is raised only in its own commit, with the measured reason.
 *
 * The command runs in its own process group, so Ctrl-C or a killed parent tears down the whole tree. A top-level run
 * first enforces every cache's age limit and size cap (scripts/lib/caches.ts). Suites of several worktrees are serialized
 * by Atlas's heavy queue, not here (the machine-wide lock and browser reaper went with Playwright, #1925).
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { availableParallelism, loadavg, tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evictAll } from "../lib/caches.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Wall-time budget in seconds of each command. Raise one only in its own commit, with the measured reason. */
export const BUDGETS = {
	/** `bun run validate`: build, types, lint, unit tests, size */
	validate: 90,
	/** `bun run test:full`: cold package build, site build, unit, DOM, SSR and fixture tests (the release gate) */
	full: 300,
} as const;
type BudgetName = keyof typeof BUDGETS;

/** The slowest `n` tests recorded in `file` (JSON lines `{name, ms}` appended by the runners). */
export function slowest(file: string, n = 10): { name: string; ms: number }[] {
	if (!existsSync(file)) return [];
	return readFileSync(file, "utf8")
		.split("\n")
		.flatMap((l) => {
			try {
				return l ? [JSON.parse(l) as { name: string; ms: number }] : [];
			} catch {
				return [];
			}
		})
		.sort((a, b) => b.ms - a.ms)
		.slice(0, n);
}

/**
 * Prints the slowest tests and the budget verdict; returns the exit code the budget adds.
 * A budget is wall time, so on a loaded machine (other suites, builds, other projects) a correct run takes several
 * times longer for no reason in the code, and failing it would make the gate a lottery (#793). When the 1-minute load
 * at the start or the end of the run is above 3/4 of the cores, the verdict is printed, with the slowest tests, but
 * does not fail the run. Windows has no load average (`os.loadavg()` is always 0 there), so whether the machine was
 * loaded is unknown and the verdict is never enforced on it (#1243). `load`/`startLoad`/`platform` are injectable for
 * the unit test.
 */
export function report(
	budget: BudgetName | undefined,
	seconds: number,
	timings: string | undefined,
	load = loadavg()[0],
	cores = availableParallelism(),
	startLoad = load,
	platform: NodeJS.Platform = process.platform
): number {
	const top = timings ? slowest(timings) : [];
	const over = budget !== undefined && seconds > BUDGETS[budget];
	if (top.length && (over || process.env.CA_TEST_SLOWEST === "1")) {
		console.error("test-run: slowest test files");
		for (const t of top) console.error(`  ${(t.ms / 1000).toFixed(1).padStart(6)}s  ${t.name}`);
	}
	if (budget === undefined) return 0;
	const peak = Math.max(load, startLoad);
	const noLoad = platform === "win32";
	const line = `${budget} ${seconds.toFixed(1)}s of ${BUDGETS[budget]}s (${noLoad ? "load average unavailable on this platform" : `load average ${peak.toFixed(1)} on ${cores} cores`})`;
	if (!over) {
		console.error(`test-run: within budget: ${line}`);
		return 0;
	}
	if (noLoad) {
		console.error(
			`test-run: OVER BUDGET, NOT ENFORCED: ${line}. A loaded machine cannot be told from a slow run here: time it on macOS or Linux.`
		);
		return 0;
	}
	if (peak > cores * 0.75) {
		console.error(
			`test-run: OVER BUDGET, NOT ENFORCED: ${line}. The machine is loaded, so this time says nothing about the code: rerun when load is below ${cores * 0.75}.`
		);
		return 0;
	}
	console.error(
		`test-run: OVER BUDGET: ${line}. A budget is a regression gate: make the run faster, or raise it in its own commit with the measured reason.`
	);
	return 1;
}

async function run(cmd: string[], budget?: BudgetName): Promise<number> {
	// A nested run (test:full runs validate-like steps under its own test-run) appends to its parent's timings.
	const nested = process.env.CA_TEST_TIMINGS !== undefined;
	if (!nested) evictAll();
	const timings = process.env.CA_TEST_TIMINGS ?? join(tmpdir(), `ca-timings-${process.pid}.jsonl`);
	if (!nested) rmSync(timings, { force: true });
	const startLoad = loadavg()[0];
	const t0 = performance.now();

	// Package binaries resolve like `bun run` does, from the cwd up to the repo root.
	const bins: string[] = [];
	for (let d = process.cwd(); d.startsWith(root); d = dirname(d)) {
		bins.push(join(d, "node_modules/.bin"));
		if (d === root) break;
	}
	// `delimiter`: ":" on macOS/Linux, ";" on Windows, where ":" made one bogus entry of the whole PATH (#1248).
	const PATH = [...bins, process.env.PATH ?? ""].join(delimiter);

	const child = spawn(cmd[0], cmd.slice(1), {
		stdio: "inherit",
		detached: true,
		env: { ...process.env, PATH, CA_TEST_TIMINGS: timings },
	});
	const stop = () => {
		try {
			if (child.pid) process.kill(-child.pid, "SIGTERM");
		} catch {}
	};
	for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
		process.on(sig, () => {
			stop();
			process.exit(130);
		});

	const code = await new Promise<number>((resolve) => {
		child.on("exit", (c, s) => resolve(c ?? (s ? 1 : 0)));
		// e.g. command not found: report and exit instead of hanging.
		child.on("error", (e) => {
			console.error(`test-run: could not start "${cmd[0]}": ${e.message}`);
			resolve(127);
		});
	});
	stop();
	const seconds = (performance.now() - t0) / 1000;
	const verdict = report(budget, seconds, timings, loadavg()[0], availableParallelism(), startLoad);
	if (!nested) rmSync(timings, { force: true });
	return code || verdict;
}

const args = process.argv.slice(2);
if (import.meta.main) {
	const flag = args[0]?.startsWith("--budget=") ? args.shift() : undefined;
	const name = flag?.slice("--budget=".length) as BudgetName | undefined;
	if (!args.length) {
		console.error("usage: bun scripts/test/test-run.ts [--budget=<name>] <command...>");
		process.exit(2);
	}
	if (name !== undefined && !(name in BUDGETS)) {
		console.error(`test-run: unknown budget "${name}" (${Object.keys(BUDGETS).join(", ")})`);
		process.exit(2);
	}
	process.exit(await run(args, name));
}
