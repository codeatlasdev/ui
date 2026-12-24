#!/usr/bin/env bun
/**
 * Issue workflow, the same for contributors and agents. One issue = one worktree = one branch =
 * one draft PR, announced on the issue the moment work starts.
 *
 * Needs an authenticated `gh`. Never touches other worktrees or branches.
 */
import { basename, join, resolve } from "node:path";
import { $ } from "bun";
import { cli, refuse } from "../lib/cli.ts";
import { issue, linkedPrs, prFor } from "./issue-gh.ts";
import {
	blockingPrs,
	issueArg,
	mainCheckout,
	REPO_OWNER,
	prTitle,
	removeWorktree,
	worktrees,
} from "./issue-lib.ts";
import { addWorktree, prBody, pushTarget, remotes, slug, UPSTREAM } from "./issue-start.ts";
import { status } from "./issue-status.ts";
import { holdLock } from "./lock.ts";

// The repository the command runs in, from its main checkout: run from a worktree, worktrees still go beside main.
const ROOT = mainCheckout(process.cwd());
const WORKTREES = resolve(ROOT, "..", `${basename(ROOT)}-worktrees`);
const LABEL = "in progress";
// Issues and pull requests are the library's, also in a clone of a fork.
process.env.GH_REPO = UPSTREAM;

const die = (msg: string): never => {
	console.error(`issue: ${msg}`);
	process.exit(1);
};

async function ensureLabel() {
	await $`gh label create ${LABEL} --color FBCA04 --description "Someone is working on it (see the linked draft PR)"`
		.cwd(ROOT)
		.quiet()
		.nothrow();
}

async function start(n: string, dryRun: boolean) {
	const is = await issue(ROOT, n).catch((e: Error) => die(e.message));
	if (is.state !== "OPEN") die(`#${n} is ${is.state.toLowerCase()}`);
	const me = (await $`gh api user -q .login`.quiet().text()).trim();
	const others = is.assignees.map((a) => a.login).filter((l) => l !== me);
	if (others.length)
		die(`#${n} is assigned to ${others.join(", ")}: coordinate on the issue first`);

	const type = is.labels.some((l) => l.name === "enhancement") ? "feat" : "fix";
	const branch = `${type}/${n}-${slug(is.title)}`;
	const dir = join(WORKTREES, `${n}-${slug(is.title)}`);

	const urls = await remotes(ROOT);
	const permission = (
		await $`gh repo view ${UPSTREAM} --json viewerPermission -q .viewerPermission`.quiet().text()
	).trim();
	const to =
		pushTarget(urls, me, permission) ??
		die(
			`you cannot push to ${UPSTREAM} and this clone has no fork of yours. Run:\n  gh repo fork --remote --remote-name fork\nthen bun run issue:start ${n} again`
		);
	const head = to.owner === REPO_OWNER ? branch : `${to.owner}:${branch}`;
	if (dryRun) {
		console.log(
			`#${n} (dry run, nothing changed)\n  worktree  ${dir}\n  push      ${to.remote} ${branch}\n  draft PR  ${head} into ${UPSTREAM} main`
		);
		return;
	}

	// From the linked-PR check to the PR creation: a second start of this issue stops here instead of opening another.
	try {
		holdLock(ROOT, `issue-start-${n}`);
	} catch (e) {
		die((e as Error).message);
	}
	// Someone already has a PR for this issue: review and land theirs instead of duplicating it.
	const taken = blockingPrs(await linkedPrs(ROOT, n), branch, to.owner);
	if (taken.length)
		die(
			`#${n} already has an open PR: ${taken.map((p) => `${p.url} (@${p.author?.login ?? p.headRepositoryOwner.login})`).join(", ")}. Review it instead of starting a new one.`
		);

	await addWorktree(ROOT, dir, branch, urls.origin);

	let pr = await prFor(ROOT, branch, to.owner);
	if (!pr) {
		await $`git commit --allow-empty -q -m ${`chore: start #${n}`}`.cwd(dir);
		await $`git push -q -u ${to.remote} ${branch}`.cwd(dir);
		pr = (
			await $`gh pr create --draft --base main --head ${head} --title ${prTitle(type, is.title)} --body ${prBody(n)}`
				.cwd(dir)
				.text()
		).trim();
	}

	await ensureLabel();
	await $`gh issue edit ${n} --add-label ${LABEL} --add-assignee @me`.cwd(ROOT).quiet().nothrow();
	await $`gh issue comment ${n} --body ${`Working on this in ${pr} (draft). Branch \`${branch}\`. Regression test first, then the fix.`}`
		.cwd(ROOT)
		.quiet();

	console.log(
		`#${n} started\n  worktree  ${dir}\n  branch    ${branch}\n  draft PR  ${pr}\n\ncd ${dir}`
	);
}

async function done(n: string) {
	const wt = (await worktrees(ROOT)).find(
		(w) => w.branch && new RegExp(`^(fix|feat)/${n}-`).test(w.branch)
	);
	const path = wt?.path;
	const branch = wt?.branch;
	if (path && branch) {
		const state = (
			await $`gh pr list --head ${branch} --state all --json state -q .[0].state`.cwd(ROOT).text()
		).trim();
		if (state === "OPEN") die(`PR for #${n} is still open: merge or close it first`);
		// Long node_modules paths on Windows (#103) and Bun's junctions (#133).
		await removeWorktree(ROOT, path).catch((e: Error) => die(`${path}: ${e.message}`));
		await $`git branch -D ${branch}`.cwd(ROOT).quiet().nothrow();
	}
	// `gh pr merge --delete-branch` may already have removed the worktree; the label still goes.
	// The issue is closed (merged) or back in the pool (PR closed): either way nobody is on it.
	await $`gh issue edit ${n} --remove-label ${LABEL}`.cwd(ROOT).quiet().nothrow();
	console.log(`#${n}: ${path ? `removed ${path} and ${branch}, ` : ""}cleared "${LABEL}"`);
}

const { flags, args } = cli({
	usage: `usage: bun run issue:start <n>          claim it: worktree, branch, draft PR, label, assignee, comment
       bun run issue:start <n> --dry-run  say where it would push and open the PR; change nothing
       bun run issue:status [--json]   open issues, who is on them and their worktree
       bun run issue:done <n>          after the PR merged or closed: remove the worktree and branch`,
	options: { json: { type: "boolean" }, "dry-run": { type: "boolean" } },
	args: [1, 2],
});
const [cmd, arg] = args;
if (cmd === "status") await status(ROOT, LABEL, flags.json ?? false);
else if (cmd === "start") await start(issueArg("issue:start", arg), flags["dry-run"] ?? false);
else if (cmd === "done") await done(issueArg("issue:done", arg));
else refuse(`issue: unknown command "${cmd}" (start, status, done)`);
