/** The rebase of a land, with git only (tests: tooling/land-queue.test.ts on throwaway repositories). */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { lines, run } from "../lib/proc.ts";
import { mergeCatalog, resolutionOf } from "./land-resolve.ts";

export type Rebased = { ok: true } | { ok: false; manual: string[] };

/**
 * Rebase the branch checked out in `cwd` onto `onto`, commit by commit. `from` is the head of a branch landed before:
 * a branch stacked on it moves only what is above, not the commits `onto` already holds squashed. A conflict that
 * needs a person aborts the rebase and is named.
 */
export function rebaseOnto(cwd: string, onto: string, from?: string): Rebased {
	const git = (...args: string[]) =>
		run("git", args, { cwd, check: false, env: { GIT_EDITOR: "true" } });
	const stage = (n: number, file: string) => git("show", `:${n}:${file}`).out;
	/** In a rebase `--ours` is `onto`, `--theirs` the commit being replayed; a deleted side has no version. */
	const take = (side: "--ours" | "--theirs", file: string) =>
		git("checkout", side, "--", file).ok
			? git("add", "--", file).ok
			: git("rm", "-qf", "--", file).ok;
	const solve = (file: string): boolean => {
		const how = resolutionOf(file);
		if (how === "generated") return take("--theirs", file);
		if (how === "ratchet") return take("--ours", file);
		if (how !== "catalog") return false;
		const merged = mergeCatalog(stage(1, file), stage(2, file), stage(3, file));
		if (!merged) return false;
		writeFileSync(join(cwd, file), merged);
		return git("add", "--", file).ok;
	};

	const stacked = from !== undefined && git("merge-base", "--is-ancestor", from, "HEAD").ok;
	let step = git("rebase", ...(stacked ? ["--onto", onto, from] : [onto]));
	while (!step.ok) {
		if (!git("rev-parse", "--verify", "--quiet", "REBASE_HEAD").ok)
			throw new Error(`git rebase failed in ${cwd}\n${step.err.trim()}`);
		const conflicted = lines(git("diff", "--name-only", "--diff-filter=U").out);
		const manual = conflicted.filter((f) => !solve(f));
		if (manual.length) {
			git("rebase", "--abort");
			return { ok: false, manual };
		}
		// Nothing left of the commit after solving: `--continue` would refuse.
		step = git("diff", "--cached", "--quiet").ok
			? git("rebase", "--skip")
			: git("rebase", "--continue");
		if (!step.ok && !conflicted.length) {
			git("rebase", "--abort");
			throw new Error(`git rebase is stuck in ${cwd}\n${step.err.trim()}`);
		}
	}
	return { ok: true };
}
