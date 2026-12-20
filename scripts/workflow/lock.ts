/**
 * A lock shared by every worktree of the clone (it lives in the git common dir), held until the process exits:
 * one `issue:land` at a time (#1878), one `issue:start` per issue (#1879). Tests: tooling/issue-workflow.test.ts and,
 * under contention, tooling/issue-lock.slow.ts.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gitCommonDir } from "./gated.ts";

const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return (e as NodeJS.ErrnoException).code === "EPERM";
	}
};

/** The holder's pid; 0 while it is between its `mkdir` and its write (alive) or when the lock is gone. */
const holder = (lock: string) => {
	try {
		return Number(readFileSync(join(lock, "pid"), "utf8")) || 0;
	} catch {
		return 0;
	}
};

/**
 * Remove the lock only if `pid` (dead) still holds it. Every remover takes `<lock>.break` first and checks again under
 * it: without that, two runs that both saw the dead pid could each delete the lock the other just created. A breaker
 * older than 10 s belongs to a run that died inside these few lines.
 */
function breakStale(lock: string, pid: number): void {
	const breaker = `${lock}.break`;
	try {
		mkdirSync(breaker);
	} catch {
		if (existsSync(breaker) && Date.now() - statSync(breaker).mtimeMs > 10_000)
			rmSync(breaker, { recursive: true, force: true });
		Bun.sleepSync(5);
		return;
	}
	try {
		if (holder(lock) === pid) rmSync(lock, { recursive: true, force: true });
	} finally {
		rmSync(breaker, { recursive: true, force: true });
	}
}

/**
 * Hold the lock `name` until this process exits (or the returned release runs). A lock whose process is gone
 * (killed, crashed) is taken over; a live one throws, naming its pid and the lock to remove if that is wrong.
 */
export function holdLock(dir: string, name: string): () => void {
	const lock = join(gitCommonDir(dir), `ca-${name}.lock`);
	for (;;) {
		try {
			mkdirSync(lock);
			break;
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
		}
		const pid = holder(lock);
		if (pid && !alive(pid)) breakStale(lock, pid);
		else if (existsSync(lock))
			throw new Error(`${name} is already running (pid ${pid || "starting"}); lock: ${lock}`);
	}
	writeFileSync(join(lock, "pid"), String(process.pid));
	const release = () => rmSync(lock, { recursive: true, force: true });
	process.once("exit", release);
	return release;
}
