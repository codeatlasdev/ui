import { afterEach, describe, expect, it } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";

// `holdLock` under real contention (#1878, #1879): a lock left by a crashed run and several runs claiming it at the
// same instant. Exactly one may hold it. Processes meet on files, never on stdout, so load cannot reorder them.
const LIB = join(import.meta.dir, "../../../../scripts/workflow/lock.ts");
const tmp: string[] = [];
afterEach(() => {
	for (const d of tmp.splice(0)) rmSync(d, { recursive: true, force: true });
});

const claimant = (dir: string, i: number) => `
import { existsSync, writeFileSync } from "node:fs";
import { holdLock } from ${JSON.stringify(LIB)};
writeFileSync(${JSON.stringify(join(dir, `ready-${i}`))}, "");
while (!existsSync(${JSON.stringify(join(dir, "go"))})) Bun.sleepSync(1);
let held = false;
try { holdLock(${JSON.stringify(dir)}, "issue-land"); held = true; } catch {}
writeFileSync(${JSON.stringify(join(dir, `result-${i}`))}, held ? "held" : "busy");
while (!existsSync(${JSON.stringify(join(dir, "done"))})) Bun.sleepSync(5);
`;

async function race(n: number): Promise<string[]> {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "ca-lock-")));
	tmp.push(dir);
	await $`git init -q ${dir}`;
	// What a crashed run leaves: the lock with the pid of a process that is gone.
	const gone = Bun.spawn(["bun", "-e", ""]);
	await gone.exited;
	const lock = join(dir, ".git", "ca-issue-land.lock");
	mkdirSync(lock);
	writeFileSync(join(lock, "pid"), String(gone.pid));
	const kids = Array.from({ length: n }, (_, i) =>
		Bun.spawn(["bun", "-e", claimant(dir, i)], { cwd: dir })
	);
	const count = (prefix: string) => readdirSync(dir).filter((f) => f.startsWith(prefix)).length;
	while (count("ready-") < n) await Bun.sleep(5);
	writeFileSync(join(dir, "go"), "");
	while (count("result-") < n) await Bun.sleep(5);
	const results = await Promise.all(
		Array.from({ length: n }, (_, i) => Bun.file(join(dir, `result-${i}`)).text())
	);
	writeFileSync(join(dir, "done"), "");
	await Promise.all(kids.map((k) => k.exited));
	expect(existsSync(lock)).toBe(false);
	return results;
}

describe("holdLock under contention", () => {
	it("one of eight runs takes over a crashed run's lock, the others stop", async () => {
		for (let round = 0; round < 5; round++) {
			const results = await race(8);
			expect(results.filter((r) => r === "held")).toHaveLength(1);
		}
	}, 60_000);
});
