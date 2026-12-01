#!/usr/bin/env bun
/**
 * Runs a browser test command so it can never leave browsers behind, and cleans up after runs
 * that were killed hard (SIGKILL, closed terminal, killed agent job).
 *
 *   bun scripts/test-run.ts [--budget=<name>] <command> [args...]   run a test command under a tracked run
 *   bun scripts/test-run.ts --reap                 only clean up dead runs of THIS repo
 *   bun scripts/test-run.ts --status               list live/dead runs and their browsers
 *
 * One suite at a time per machine: a run takes the lock in `$TMPDIR/ca-test-lock` (`CA_TEST_LOCK_DIR` overrides; shared by every
 * worktree and checkout) and a second run waits, printing who holds it, instead of starting more
 * browsers on top of the first. A lock whose holder died is taken over. Set CA_TEST_LOCK=0 to skip
 * (CI runners are single-tenant).
 *
 * Time budgets: `--budget=<name>` gives the command a wall-time budget (BUDGETS below, the one place
 * they live). When it ends, the 10 slowest tests are printed (runners append `{name, ms}` lines to
 * `CA_TEST_TIMINGS`: tests/timing-reporter.ts for Playwright, packages/ui/tests/timing-reporter.ts for
 * Vitest), and a run over its budget FAILS, so slowness is caught like any other regression. The
 * clock starts after the lock is taken: time spent waiting for another suite is not this suite's.
 * A budget is raised only in its own commit, with the measured reason.
 *
 * Ownership is explicit, never guessed: every run gets an id, written to
 * `.cache/test-runs/<id>.json` with the runner's pid, and exported as CA_TEST_RUN. The Vitest and
 * Playwright configs pass it to every browser as `--ca-test-run=<id>`. The reaper only kills
 * processes carrying the id of a run whose runner is gone. Other projects (and other runs of this
 * repo that are still alive) are never touched, even though they share ~/Library/Caches/ms-playwright.
 */
import { spawn, spawnSync } from "node:child_process";
import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { availableParallelism, loadavg, tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evictAll } from "./caches.ts";
import { cpuCap, lowPriority } from "./cpu-cap.ts";
import { ensureBrowsers } from "./ensure-browsers.ts";
import { gitCommonDir } from "./gated.ts";

/** One JSON line per top-level run (`bun run test:history`), shared by every worktree; capped in scripts/caches.ts.
 * `CA_TEST_HISTORY` moves it (the lock tests drive the real CLI and must not write here). */
export const historyFile = () =>
	process.env.CA_TEST_HISTORY ?? join(gitCommonDir(root), "ca-test-history.jsonl");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const runsDir = join(root, ".cache/test-runs");
const TAG = "--ca-test-run=";

interface RunRecord {
	id: string;
	runner: number;
	started: string;
	cwd: string;
	cmd: string[];
}

const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return (e as NodeJS.ErrnoException).code === "EPERM";
	}
};

/** pid, ppid and full command of every process (one `ps` call). */
function processes(): { pid: number; ppid: number; cmd: string }[] {
	const out = spawnSync("ps", ["-axo", "pid=,ppid=,command="], { encoding: "utf8" }).stdout ?? "";
	return out
		.split("\n")
		.map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
		.filter((m): m is RegExpMatchArray => m !== null)
		.map((m) => ({ pid: Number(m[1]), ppid: Number(m[2]), cmd: m[3] }));
}

/** Browser main processes tagged with this run id, plus all their descendants. */
function taggedTree(id: string): number[] {
	const all = processes();
	const roots = all.filter((p) => p.cmd.includes(`${TAG}${id}`)).map((p) => p.pid);
	const out = new Set(roots);
	let grew = true;
	while (grew) {
		grew = false;
		for (const p of all)
			if (out.has(p.ppid) && !out.has(p.pid)) {
				out.add(p.pid);
				grew = true;
			}
	}
	return [...out];
}

function killAll(pids: number[]) {
	for (const pid of pids) {
		try {
			process.kill(pid, "SIGTERM");
		} catch {}
	}
	if (!pids.length) return;
	spawnSync("sleep", ["1"]);
	for (const pid of pids)
		if (alive(pid))
			try {
				process.kill(pid, "SIGKILL");
			} catch {}
}

function records(): RunRecord[] {
	if (!existsSync(runsDir)) return [];
	return readdirSync(runsDir)
		.filter((f) => f.endsWith(".json"))
		.flatMap((f) => {
			try {
				return [JSON.parse(readFileSync(join(runsDir, f), "utf8")) as RunRecord];
			} catch {
				rmSync(join(runsDir, f), { force: true });
				return [];
			}
		});
}

/** Kills the browsers of runs whose runner died, then forgets those runs. Returns killed pids. */
export function reap(): number {
	let killed = 0;
	for (const r of records()) {
		if (alive(r.runner)) continue;
		const pids = taggedTree(r.id);
		killAll(pids);
		killed += pids.length;
		rmSync(join(runsDir, `${r.id}.json`), { force: true });
	}
	return killed;
}

function status() {
	const h = holder();
	console.log(h && alive(h.pid) ? `test lock: ${describeHolder(h)}` : "test lock: free");
	const rs = records();
	if (!rs.length) return console.log("no recorded test runs");
	for (const r of rs) {
		const state = alive(r.runner) ? "running" : "dead (will be reaped)";
		console.log(
			`${r.id}  ${state}  browsers=${taggedTree(r.id).length}  ${r.cmd.join(" ")}  (${r.cwd})`
		);
	}
}

const lockDir = process.env.CA_TEST_LOCK_DIR ?? join(tmpdir(), "ca-test-lock");
/** The machine-wide lock: only its holder may evict the machine's caches (#946). A run with a lock of its own
 * (the runner's tests) is not the one browser run on this machine, so it must not touch $TMPDIR's stores. */
const machineLock = process.env.CA_TEST_LOCK_DIR === undefined;
const holderFile = join(lockDir, "holder.json");

interface Holder {
	pid: number;
	started: string;
	cwd: string;
	cmd: string[];
}

const holder = (): Holder | undefined => {
	try {
		return JSON.parse(readFileSync(holderFile, "utf8")) as Holder;
	} catch {
		return undefined;
	}
};

const describeHolder = (h: Holder) =>
	`pid ${h.pid}, since ${h.started.slice(11, 19)}Z, ${h.cmd.join(" ")} (${h.cwd})`;

/**
 * Takes the machine-wide lock, waiting while a live run holds it. The lock is a directory holding `holder.json`, and
 * it is published whole: the directory is built beside the lock and `rename`d into place, which is atomic and fails
 * while the lock exists. (`mkdir` then writing the holder left a window where a live run's lock had no holder, and a
 * waiter that saw it took it for a dead run's and deleted it: two runs inside at once, #952.) A lock whose holder is
 * dead, or that has no readable holder, is taken over.
 */
export async function acquireLock(me: Holder, poll = 2_000): Promise<void> {
	let announced = 0;
	const staging = `${lockDir}.${process.pid}.new`;
	for (;;) {
		rmSync(staging, { recursive: true, force: true });
		mkdirSync(staging);
		writeFileSync(join(staging, "holder.json"), JSON.stringify(me));
		try {
			renameSync(staging, lockDir);
			return;
		} catch (e) {
			rmSync(staging, { recursive: true, force: true });
			// The lock is there (ENOTEMPTY/EEXIST on POSIX, EPERM/EACCES on Windows): anything else is a real error.
			if (
				!["ENOTEMPTY", "EEXIST", "EPERM", "EACCES"].includes(
					(e as NodeJS.ErrnoException).code ?? ""
				)
			)
				throw e;
		}
		const h = holder();
		if (h && alive(h.pid)) {
			if (announced !== h.pid) {
				console.error(`test-run: waiting for the test lock held by ${describeHolder(h)}`);
				announced = h.pid;
			}
		} else if (h ? takeOver(h.pid) : holderless() && takeOver(undefined)) {
			continue;
		}
		await new Promise((r) => setTimeout(r, poll));
	}
}

/** A lock whose holder file is missing, empty or cut short is stale only once it is old: a fresh one may be a lock
 * being written (the file is created empty, then filled: a waiter that read it in between deleted a LIVE lock and ran
 * at once, #952) or one released a moment ago, which a waiter would otherwise delete under the next holder. */
function holderless(): boolean {
	try {
		return Date.now() - statSync(lockDir).mtimeMs > 10_000;
	} catch {
		return false;
	}
}

/**
 * Removes a lock whose holder `dead` (a pid, or undefined for one with no holder) is gone. Takeovers are serialized by
 * a mutex directory and the lock is judged again inside it: a dead lock cannot be replaced or released by anyone else
 * (a publisher's `rename` fails while it exists, and its holder is dead), so what was judged is what gets moved. Moving
 * a lock first and judging it after would take a LIVE lock out of place for a moment: its holder's release finds
 * nothing to release, and another run publishes beside it (two runs inside at once, #952). Returns false when another
 * waiter is doing it (wait and look again), true when the lock is gone or was not stale (look again now).
 */
function takeOver(dead: number | undefined): boolean {
	const mutex = `${lockDir}.takeover`;
	try {
		mkdirSync(mutex);
	} catch {
		// A taker that crashed inside would block everyone: the mutex is held for microseconds, so an old one is leftover.
		try {
			if (Date.now() - statSync(mutex).mtimeMs > 10_000)
				rmSync(mutex, { recursive: true, force: true });
		} catch {}
		return false;
	}
	try {
		const h = holder();
		const stale =
			dead === undefined ? h === undefined && holderless() : h?.pid === dead && !alive(dead);
		if (!stale) return true;
		const moved = `${lockDir}.${process.pid}.stale`;
		try {
			renameSync(lockDir, moved);
		} catch {
			return true;
		}
		rmSync(moved, { recursive: true, force: true });
		return true;
	} finally {
		rmSync(mutex, { recursive: true, force: true });
	}
}

/** Gives the lock up atomically: moved away whole, then deleted, so a waiter never sees a lock with its holder file
 * half removed (it would take that for a dead run's and delete a lock the next run has just published). */
export function releaseLock(pid: number) {
	if (holder()?.pid !== pid) return;
	const gone = `${lockDir}.${pid}.released`;
	try {
		renameSync(lockDir, gone);
	} catch {}
	rmSync(gone, { recursive: true, force: true });
}

/** Wall-time budget in seconds of each command. Raise one only in its own commit, with the measured reason. */
export const BUDGETS = {
	/** `bun run test` / `test:changed` with a NARROW selection (one that widens to every component test runs under `landShared`, scripts/test-graph.ts `resolveBudget`) */
	changed: 60,
	/** `bun run validate`: build, types, lint, unit tests, size */
	validate: 90,
	/** `issue-land.ts`: `test:changed --land` (affected tests, changed screenshots, the route canaries) */
	land: 180,
	/**
	 * `issue-land.ts` when a SHARED file changed: every component test, and the route sweep thinned to representatives
	 * (gallery items, atlas terms, the docs pages that still render every component folder; the pages the diff changed
	 * stay), no screenshots. It was 420 s (#596): unit 8 s + components 80 s + package 12 s + site 134 s + routes 148 s =
	 * 382.5 s, which broke the rule that no test command takes 5 minutes. Now the social cards are cached and rendered
	 * four at a time, the site build runs beside the unit and component tests, and the sweep is 649 tests instead of
	 * 1044 (#598). Measured at load 7 on 12 cores, a shared change (components ALL 210 files): 224.8 s with a cold card
	 * cache (package 11 s, then site build 125 s beside the tests, then routes 88 s) and 193.5 s with a warm one (site
	 * build 94 s). The full sweep stays at release (`test:full`). Do not raise it again: make the run faster.
	 * A dev run (`bun run test`) widened to every component test gets it too: the full component set alone is ~80 s
	 * (95 s at load 10.5 on the happy-dom bump #588), over the 60 s `changed` budget that assumed a narrow selection.
	 */
	landShared: 240,
	/** `bun run test:full`: package and site build, unit, every component test, fixtures (release gate, part 1 of 4) */
	full: 300,
	/** `bun run test:e2e`: the site's behaviour specs at both viewports, WebKit, a11y, the zero-browser HTML checks of every page (part 2 of 4) */
	e2e: 300,
	/** `bun run test:routes`: layout and axe on every page, the gallery items and atlas terms through representatives (part 3 of 4) */
	routes: 300,
	/** `bun run test:vrt`: every component and site screenshot (release gate, part 4 of 4) */
	vrt: 180,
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
		console.error("test-run: slowest tests");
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
	const reaped = reap();
	if (reaped)
		console.error(`test-run: cleaned ${reaped} browser process(es) left by an interrupted run`);

	// A nested run (`test:changed` runs vitest and playwright through test-run too) reuses the lock its
	// parent holds instead of waiting for it forever.
	const parent = Number(process.env.CA_TEST_LOCK_HELD);
	const topLevel = !(parent && alive(parent));
	const locked = process.env.CA_TEST_LOCK !== "0" && topLevel;
	if (locked)
		await acquireLock({
			pid: process.pid,
			started: new Date().toISOString(),
			cwd: process.cwd(),
			cmd,
		});
	// Holding the lock, nothing else is running: enforce every cache's age limit and size cap (scripts/caches.ts), so a
	// store never outgrows its cap between two cleanups, and drop the reports, traces and attachments of the previous
	// run. Only the run that took the lock: a nested run keeps its parent's, and a run without the lock (`validate`,
	// CA_TEST_LOCK=0) would delete the files of the browser run that holds it (#873).
	if (locked && machineLock) evictAll(false, true);
	if (/vitest|playwright|test-changed|test-full/.test(cmd.join(" "))) ensureBrowsers();

	const startLoad = loadavg()[0];
	const t0 = performance.now();
	// One timings file per top-level run; a nested run appends to its parent's.
	const timings = process.env.CA_TEST_TIMINGS ?? join(tmpdir(), `ca-timings-${process.pid}.jsonl`);
	rmSync(process.env.CA_TEST_TIMINGS ? "/nonexistent" : timings, { force: true });

	mkdirSync(runsDir, { recursive: true });
	const id = `${Date.now().toString(36)}-${process.pid}`;
	const record: RunRecord = {
		id,
		runner: process.pid,
		started: new Date().toISOString(),
		cwd: process.cwd(),
		cmd,
	};
	const file = join(runsDir, `${id}.json`);
	writeFileSync(file, JSON.stringify(record));

	// Package binaries (vitest, playwright) resolve like `bun run` does, from the cwd up to the repo root.
	const bins: string[] = [];
	for (let d = process.cwd(); d.startsWith(root); d = dirname(d)) {
		bins.push(join(d, "node_modules/.bin"));
		if (d === root) break;
	}
	// `delimiter`: ":" on macOS/Linux, ";" on Windows, where ":" made one bogus entry of the whole PATH (#1248).
	const PATH = [...bins, process.env.PATH ?? ""].join(delimiter);

	// Own process group, so a signal or exit tears down the whole test tree (workers, servers).
	// The whole tree runs at low priority (scripts/cpu-cap.ts, #632): `taskpolicy`/`nice` exec the command, so the
	// pid, the process group and the signals below are the command's own.
	const launch = lowPriority(cmd);
	const child = spawn(launch[0], launch.slice(1), {
		stdio: "inherit",
		detached: true,
		env: {
			...process.env,
			PATH,
			CA_TEST_RUN: id,
			CA_TEST_TIMINGS: timings,
			CA_TEST_LOCK_HELD: String(topLevel ? process.pid : parent),
		},
	});

	let finished = false;
	const cleanup = () => {
		if (finished) return;
		finished = true;
		try {
			if (child.pid) process.kill(-child.pid, "SIGTERM");
		} catch {}
		killAll(taggedTree(id));
		rmSync(file, { force: true });
		if (locked) releaseLock(process.pid);
	};
	for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
		process.on(sig, () => {
			cleanup();
			process.exit(130);
		});

	const code = await new Promise<number>((resolve) => {
		child.on("exit", (c, s) => resolve(c ?? (s ? 1 : 0)));
		// e.g. command not found: report and exit instead of hanging with a stale record.
		child.on("error", (e) => {
			console.error(`test-run: could not start "${cmd[0]}": ${e.message}`);
			resolve(127);
		});
	});
	cleanup();
	const seconds = (performance.now() - t0) / 1000;
	const verdict = report(budget, seconds, timings, loadavg()[0], availableParallelism(), startLoad);
	if (!process.env.CA_TEST_TIMINGS_KEEP && timings.includes(`ca-timings-${process.pid}`))
		rmSync(timings, { force: true });
	// Top-level runs only: a nested run is part of its parent's line.
	if (topLevel) {
		const load = Math.round(Math.max(startLoad, loadavg()[0]) * 10) / 10;
		const entry = {
			date: new Date().toISOString(),
			cmd: cmd.join(" "),
			budget,
			seconds: Math.round(seconds * 10) / 10,
			load,
			code: code || verdict,
			cwd: process.cwd(),
		};
		appendFileSync(historyFile(), `${JSON.stringify(entry)}\n`);
	}
	return code || verdict;
}

const args = process.argv.slice(2);
if (!import.meta.main) {
	// imported by tests: no CLI
} else if (args[0] === "--reap") {
	const n = reap();
	console.log(
		n ? `test-run: cleaned ${n} browser process(es) from dead runs` : "test-run: nothing to clean"
	);
} else if (args[0] === "--status") {
	status();
} else if (args[0] === "--history") {
	const file = historyFile();
	const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
	for (const l of lines.slice(-30)) {
		const r = JSON.parse(l) as {
			date: string;
			seconds: number;
			load: number;
			code: number;
			cmd: string;
		};
		const verdict = r.code ? "FAIL" : "ok  ";
		console.log(
			`${r.date.slice(0, 16)}  ${String(r.seconds).padStart(6)}s  ${String(r.load).padStart(5)}  ${verdict}  ${r.cmd}`
		);
	}
} else if (args.length) {
	const flag = args[0].startsWith("--budget=") ? args.shift() : undefined;
	const name = flag?.slice("--budget=".length) as BudgetName | undefined;
	if (name !== undefined && !(name in BUDGETS)) {
		console.error(`test-run: unknown budget "${name}" (${Object.keys(BUDGETS).join(", ")})`);
		process.exit(2);
	}
	process.exit(await run(args, name));
} else {
	console.error(
		"usage: bun scripts/test-run.ts [--budget=<name>] <command...> | --reap | --status | --history"
	);
	process.exit(2);
}
