/** Rebase on main, regenerate, run `validate` and push: HEAD is then a validated tree. */
import { availableParallelism, loadavg } from "node:os";
import { isGenerated } from "../lib/generated-paths.ts";
import { lines, run } from "../lib/proc.ts";
import { timeoutOnly, waitForIdle } from "./land-flow.ts";
import { must } from "./land-gh.ts";
import { rebaseOnto } from "./land-rebase.ts";
import { resolutionOf } from "./land-resolve.ts";

/** Generated files and the ceilings `regenerate` lowers: the only ones a land commits. */
const isRewritten = (path: string) =>
	isGenerated(path) || resolutionOf(path) === "ratchet" || path === "packages/ui/size-limit.json";

/** Paths of `git status --porcelain` (a rename prints "old -> new": the new path is what exists). */
export const statusPaths = (wt: string, ...flags: string[]): string[] =>
	lines(must("git", ["status", "--porcelain", ...flags], wt)).map(
		(l) => l.slice(3).split(" -> ").at(-1) as string
	);

const idle = (n: string) =>
	waitForIdle({
		load: () => loadavg()[0],
		cores: availableParallelism(),
		sleep: (ms) => Bun.sleep(ms),
		log: (line) => console.error(`#${n}: ${line}`),
	});

/** A bun command with its output on stderr: stdout is the land's result (`--json`). */
const shown = (args: string[], cwd: string) =>
	Bun.spawnSync(["bun", ...args], { cwd, stdio: ["inherit", 2, "inherit"] }).exitCode === 0;

/** `validate`, again while the only red is tests that ran out of time and pass on their own. */
async function validate(n: string, wt: string): Promise<void> {
	for (let attempt = 1; ; attempt++) {
		await idle(n);
		const r = Bun.spawnSync(["bun", "run", "validate", "--json"], {
			cwd: wt,
			stdout: "pipe",
			stderr: "inherit",
		});
		if (r.exitCode === 0) return;
		const report = r.stdout.toString().trim().split("\n").at(-1) ?? "";
		const failed = report.startsWith("{") ? JSON.parse(report).failed : [];
		const files = attempt < 3 ? timeoutOnly(failed) : undefined;
		const reruns = failed.map((s: { rerun: string }) => s.rerun).join("\n  ");
		if (!files)
			throw new Error(
				`validate is red in ${wt}. Rerun what failed:\n  ${reruns || "bun run validate"}`
			);
		console.error(`#${n}: out of time, running alone: ${files.join(" ")}`);
		await idle(n);
		if (!shown(["run", "test", ...files], wt))
			throw new Error(`they fail alone too, in ${wt}:\n  bun run test ${files.join(" ")}`);
	}
}

export async function gate(n: string, wt: string, previous?: string): Promise<void> {
	must("git", ["fetch", "-q", "origin", "main"], wt);
	// Leftovers from an earlier attempt: these are rebuilt below, anything else stops here.
	for (const f of statusPaths(wt, "--untracked-files=no"))
		if (isRewritten(f)) must("git", ["checkout", "--", f], wt);
	const clean = () => {
		const dirty = statusPaths(wt, "--untracked-files=no");
		if (dirty.length)
			throw new Error(`uncommitted changes in ${wt}, commit them:\n  ${dirty.join("\n  ")}`);
	};
	clean();
	const rebased = rebaseOnto(wt, "origin/main", previous);
	if (!rebased.ok)
		throw new Error(
			`conflicts a person has to resolve, rebase aborted:\n  ${rebased.manual.join("\n  ")}\ngit -C ${wt} rebase origin/main`
		);
	// A rebase can change bun.lock: plain install (not frozen).
	must("bun", ["install"], wt);
	await idle(n);
	if (!shown(["run", "regenerate"], wt))
		throw new Error(`regenerate failed in ${wt}:\n  bun run regenerate`);
	// Never sweep stray files into the commit. Untracked generated ones count: a new demo creates its
	// site/public/api/v1 files for the first time (#589).
	for (const f of statusPaths(wt, "--untracked-files=all"))
		if (isRewritten(f)) must("git", ["add", "--", f], wt);
	if (!run("git", ["diff", "--cached", "--quiet"], { cwd: wt, check: false }).ok)
		must("git", ["commit", "-qm", "chore: regenerate references and ratchets after rebase"], wt);
	clean();
	await validate(n, wt);
	must("git", ["push", "-q", "--force-with-lease"], wt);
}
