// `bun run issue:land <issue>...`: land the PRs of a row of issues, one after the other. Each is rebased on the one
// before, regenerated, gated (validate), pushed and squash-merged, exactly the validated head (#859, #1878). The first
// red one stops the row and prints the command that goes on. TypeScript, so a maintainer lands the same way on
// Windows, macOS and Linux (#1324).
import { cli, refuse } from "../lib/cli.ts";
import { die, git } from "../lib/proc.ts";
import { ciRuns } from "./issue-gh.ts";
import { issueArg, mainCheckout } from "./issue-lib.ts";
import { ciBlocker, issueOfBranch, landBlocker } from "./land-flow.ts";
import { gate, statusPaths } from "./land-gate.ts";
import { mainCi, must } from "./land-gh.ts";
import { merge } from "./land-merge.ts";
import { type LandPr, landPr } from "./land-pr.ts";
import { runQueue } from "./land-queue.ts";
import { holdLock } from "./lock.ts";

// The main checkout, also when this copy of the script lives in a worktree: the cleanup must not run inside the
// worktree it removes (#1326).
const ROOT = mainCheckout(import.meta.dir);
const { args, flags } = cli({
	usage: `usage: bun run issue:land <issue>...      rebase, regenerate, validate, push, squash-merge, clean up
       bun run issue:land --here          the issue of the worktree you are in
       bun run issue:land --dry-run ...   what would be landed, closed and removed; changes nothing
       bun run issue:land --json ...      the result on stdout as JSON
A PR that closes several issues cleans up all of them; a body line "Includes #12, #13" closes those PRs.
Exit 0: all landed. Exit 1: stopped, with the command that goes on.`,
	options: { "dry-run": { type: "boolean" }, json: { type: "boolean" }, here: { type: "boolean" } },
	args: [0, 50],
});
if (flags.here) {
	const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
	const n = issueOfBranch(branch);
	if (!n)
		refuse(
			`issue:land --here: "${branch}" is not an issue branch; name the issue: bun run issue:land <issue>`
		);
	args.push(n);
}
if (!args.length)
	refuse("issue:land needs an issue number: bun run issue:land 123, or --here in its worktree");
const issues = [...new Set(args.map((a) => issueArg("issue:land", a)))];

/** The PR of an issue, when nothing keeps it from landing; asked before the wait for a free machine (#2159). */
async function ready(n: string): Promise<LandPr> {
	const pr = await landPr(ROOT, n);
	const changed = must("git", ["diff", "--name-only", "origin/main...HEAD"], pr.worktree);
	const why =
		landBlocker({
			dirty: statusPaths(pr.worktree, "--untracked-files=no"),
			changed: changed.split("\n").filter(Boolean),
		}) ?? ciBlocker(ciRuns(pr.worktree));
	if (why) throw new Error(`${why}\n  in ${pr.worktree}`);
	return pr;
}

if (flags["dry-run"]) {
	const plan = [];
	for (const n of issues)
		plan.push(await ready(n).catch((e: Error) => ({ issue: n, blocked: e.message })));
	if (flags.json) console.log(JSON.stringify(plan, null, "\t"));
	else
		for (const p of plan)
			console.log(
				"blocked" in p
					? `#${p.issue} blocked: ${p.blocked}`
					: `#${p.issue} PR #${p.pr} ${p.branch}\n  closes ${p.closes.join(" ")}; includes ${p.includes.join(" ") || "no PR"}\n  ${p.worktree}`
			);
	process.exit(plan.some((p) => "blocked" in p) ? 1 : 0);
}

// Two lands at once rebase onto a main the other is about to move, and race each other's validate (#1878).
try {
	holdLock(ROOT, "issue-land");
} catch (e) {
	die(`issue:land: ${(e as Error).message}`);
}
const prs = new Map<string, LandPr>();
const result = await runQueue(issues, {
	prepare: async (n, previous) => {
		must("git", ["fetch", "-q", "origin", "main"], ROOT);
		const pr = await ready(n);
		prs.set(n, pr);
		console.error(`== #${n}  PR #${pr.pr}  ${pr.branch}`);
		await gate(n, pr.worktree, previous);
	},
	merge: (n) => merge(ROOT, prs.get(n) as LandPr),
	ci: (sha) => mainCi(ROOT, sha),
});
if (flags.json) console.log(JSON.stringify(result));
else if (result.landed.length)
	console.log(`landed: ${result.landed.map((n) => `#${n}`).join(" ")}`);
if (result.failed)
	die(`#${result.failed.issue}: ${result.failed.why}\nnext: ${result.failed.next}`);
