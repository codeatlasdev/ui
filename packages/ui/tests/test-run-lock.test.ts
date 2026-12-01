import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cleanTmp, tmpDir } from "./tmp";

// scripts/test-run.ts keeps one suite at a time per machine: a second run waits and says who holds
// the lock instead of starting more browsers on top of the first. These tests drive the real CLI.
const SCRIPT = join(import.meta.dir, "../../../scripts/test-run.ts");
afterAll(cleanTmp);

// Every process a test starts is killed when the file ends, pass or fail: a failed assertion would
// otherwise leave a holder running (its `sh` loop never sees the marker file).
const started: ReturnType<typeof Bun.spawn>[] = [];
afterAll(() => {
	for (const p of started) p.kill();
});

// `bun run validate` runs this suite under test-run.ts itself, which exports the markers of ITS lock and
// timings file, and `CA_TEST_LOCK=0` (validate takes no lock). The CLIs started here must behave like a
// top-level run that locks: inheriting either makes them skip or reuse a lock instead of the one under test.
const { CA_TEST_LOCK, CA_TEST_LOCK_HELD, CA_TEST_TIMINGS, CA_TEST_RUN, ...inherited } = process.env;

const run = (lockDir: string, args: string[]) => {
	const p = Bun.spawn([process.execPath, SCRIPT, ...args], {
		env: {
			...inherited,
			CA_TEST_LOCK_DIR: lockDir,
			CA_TEST_HISTORY: join(lockDir, "..", "history.jsonl"),
		},
		stdout: "pipe",
		stderr: "pipe",
	});
	started.push(p);
	return p;
};

const until = async (what: string, ok: () => boolean, ms = 10_000) => {
	const end = Date.now() + ms;
	while (!ok()) {
		if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
		await Bun.sleep(25);
	}
};

describe("test-run lock", () => {
	it("a second run waits for the first and names the holder", async () => {
		const dir = join(tmpDir("ca-lock-"), "lock");
		const marker = join(tmpDir("ca-lock-m-"), "go");
		// First run: holds the lock until the marker file appears.
		const first = run(dir, [
			"sh",
			"-c",
			`while [ ! -f ${JSON.stringify(marker)} ]; do sleep 0.05; done`,
		]);
		await until("first run to take the lock", () => existsSync(join(dir, "holder.json")));

		const second = run(dir, ["sh", "-c", "echo second-ran"]);
		// The signal that it is waiting is the message itself: read stderr until it appears.
		let err = "";
		const reader = second.stderr.getReader();
		while (!err.includes("waiting for the test lock held by")) {
			const { value, done } = await reader.read();
			if (done) break;
			err += new TextDecoder().decode(value);
		}
		// Under load this has failed without a trace (#952): the messages carry what the runs printed.
		expect(err, `second run stderr:\n${err}`).toContain(`pid ${first.pid}`);
		expect(second.exitCode, `second run stderr:\n${err}`).toBeNull(); // still waiting

		writeFileSync(marker, "");
		expect(await first.exited).toBe(0);
		expect(await second.exited).toBe(0);
		expect(await new Response(second.stdout).text()).toContain("second-ran");
		expect(existsSync(dir)).toBe(false);
	}, 30_000);

	it("takes over a lock whose holder died", async () => {
		const dir = join(tmpDir("ca-lock-"), "lock");
		// A pid that is gone: spawn and reap a short process.
		const dead = Bun.spawn(["true"]);
		await dead.exited;
		Bun.spawnSync(["mkdir", "-p", dir]);
		writeFileSync(
			join(dir, "holder.json"),
			JSON.stringify({ pid: dead.pid, started: new Date().toISOString(), cwd: "/x", cmd: ["gone"] })
		);
		const p = run(dir, ["sh", "-c", "echo took-over"]);
		const code = await p.exited;
		const [out, err] = [await new Response(p.stdout).text(), await new Response(p.stderr).text()];
		expect(code, `exit ${code}\nstdout:\n${out}\nstderr:\n${err}`).toBe(0);
		expect(out, `stderr:\n${err}`).toContain("took-over");
	}, 20_000);

	// #952: `writeFileSync` creates holder.json EMPTY and then fills it, and these tests move on as soon as the file
	// exists. A run that reads it in between saw no holder, took the live lock for abandoned, deleted it and ran at
	// once: no "waiting" message, `--status` saying "free". Reproduced here without timing: the half-written file is
	// made by hand and stays that way.
	it.each([
		["empty", ""],
		["cut short", '{"pid":'],
	])(
		"does not take a fresh lock whose holder file is %s",
		async (_, content) => {
			const dir = join(tmpDir("ca-lock-"), "lock");
			mkdirSync(dir);
			writeFileSync(join(dir, "holder.json"), content);
			const p = run(dir, ["sh", "-c", "echo took-over"]);
			await Promise.race([p.exited, Bun.sleep(800)]); // old code: gone within ~300 ms
			const why = `exit ${p.exitCode}, the lock ${existsSync(dir) ? "is still there" : "was deleted"}`;
			expect(p.exitCode, why).toBeNull();
			expect(existsSync(dir), why).toBe(true);
			p.kill();
		},
		20_000
	);

	it.each([
		["never got one", undefined],
		["has an empty one", ""],
	])(
		"takes over an old lock directory that %s",
		async (_, content) => {
			const dir = join(tmpDir("ca-lock-"), "lock");
			mkdirSync(dir);
			if (content !== undefined) writeFileSync(join(dir, "holder.json"), content);
			const old = new Date(Date.now() - 60_000);
			utimesSync(dir, old, old);
			const p = run(dir, ["sh", "-c", "echo took-over"]);
			const code = await p.exited;
			const [out, err] = [await new Response(p.stdout).text(), await new Response(p.stderr).text()];
			expect(code, `exit ${code}\nstdout:\n${out}\nstderr:\n${err}`).toBe(0);
			expect(out, `stderr:\n${err}`).toContain("took-over");
		},
		20_000
	);

	it("--status reports the holder, --reap never waits for it", async () => {
		const dir = join(tmpDir("ca-lock-"), "lock");
		const marker = join(tmpDir("ca-lock-m-"), "go");
		const first = run(dir, [
			"sh",
			"-c",
			`while [ ! -f ${JSON.stringify(marker)} ]; do sleep 0.05; done`,
		]);
		await until("first run to take the lock", () => existsSync(join(dir, "holder.json")));

		const status = run(dir, ["--status"]);
		await status.exited;
		const said = await new Response(status.stdout).text();
		const why = `--status stdout:\n${said}\nstderr:\n${await new Response(status.stderr).text()}`;
		expect(said, why).toContain(`test lock: pid ${first.pid}`);
		const reap = run(dir, ["--reap"]);
		expect(await reap.exited).toBe(0);

		writeFileSync(marker, "");
		await first.exited;
	}, 20_000);
});

// #952: the lock was taken with `mkdir` and only then given its holder file, released with a recursive delete, and a
// waiter that found the directory without a readable holder deleted it as stale. In those windows a live run's lock was
// stolen (two runs inside at once, `--status` saying "free"); they open wide when the machine is loaded enough to pause
// a process between two steps. Workers share one lock and take and release it in a tight loop (1 ms poll); the
// critical section is a file created with `wx`, so any overlap is a stolen lock.
const WORKER = `
const { acquireLock, releaseLock } = await import(process.env.RUNNER);
const { writeFileSync, rmSync } = await import("node:fs");
const crit = process.env.CRIT;
let overlaps = 0;
for (let i = 0; i < Number(process.env.ROUNDS); i++) {
	try {
		await acquireLock({ pid: process.pid, started: new Date().toISOString(), cwd: "/", cmd: ["w"] }, 1);
	} catch (e) { console.error(String(e)); overlaps++; continue; }
	let mine = true;
	try { writeFileSync(crit, String(process.pid), { flag: "wx" }); } catch { overlaps++; mine = false; }
	await Bun.sleep(1);
	if (mine) rmSync(crit, { force: true });
	releaseLock(process.pid);
}
// A string, not a number: under FORCE_COLOR (validate sets it) Bun's console.log paints numbers with ANSI codes.
process.stdout.write(\`\${overlaps}\\n\`);
`;

describe("test-run lock hand-off", () => {
	it("never lets two runs hold the lock at once", async () => {
		const base = tmpDir("ca-lock-x-");
		const lock = join(base, "lock");
		// A file, not `bun -e`: Bun 1.4.5 crashes at startup on `-e` scripts now and then (Trap instruction, 0 ms).
		const script = join(tmpDir("ca-lock-w-"), "worker.ts");
		writeFileSync(script, WORKER);
		const workers = Array.from({ length: 6 }, (_, n) => {
			const p = Bun.spawn([process.execPath, script], {
				env: {
					...inherited,
					CA_TEST_LOCK_DIR: lock,
					RUNNER: SCRIPT,
					CRIT: join(base, "crit"),
					ROUNDS: String(4 + n * 8), // uneven: a run that ends leaves its pid dead behind a lock others took
				},
				stdout: "pipe",
				stderr: "pipe",
			});
			started.push(p);
			return p;
		});
		const results = await Promise.all(
			workers.map(async (p) => {
				const out = await new Response(p.stdout).text();
				const err = await new Response(p.stderr).text();
				return { code: await p.exited, out: out.trim(), err };
			})
		);
		for (const r of results) {
			expect(r.code, r.err).toBe(0);
			expect(r.out, `a worker found another run inside the lock\n${r.err}`).toBe("0");
		}
		// Nothing is left behind: no lock, no staging directory.
		expect(readdirSync(base)).toEqual([]);
	}, 30_000);
});
