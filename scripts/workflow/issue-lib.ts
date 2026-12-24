/** Decisions and git helpers of scripts/workflow/issue.ts (tests: packages/ui/tests/tooling/issue-workflow.test.ts). */
import { existsSync, realpathSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { $ } from "bun";
import { refuse } from "../lib/cli.ts";
import { TYPES } from "./commit-message.ts";
import { gitCommonDir } from "./gated.ts";

export const REPO_OWNER = "codeatlasdev";

/** The main checkout of the repository `dir` belongs to, also when `dir` is one of its worktrees (#1326). */
export function mainCheckout(dir: string): string {
	return realpathSync(dirname(gitCommonDir(dir)));
}

export interface PrRef {
	number: number;
	url: string;
	state: string;
	headRefName: string;
	headRepositoryOwner: { login: string };
	author?: { login: string };
}

/** Our PR for a branch: same head name AND from the repository we push to (another fork can reuse the slug). */
export function ownPr(prs: PrRef[], branch: string, owner = REPO_OWNER): PrRef | undefined {
	// Only an open PR is current: a closed one (#839) would leave the branch unpushed and PR-less (#938).
	return prs.find(
		(p) => p.state === "OPEN" && p.headRefName === branch && p.headRepositoryOwner.login === owner
	);
}

/** Open PRs already linked to the issue (`Closes #n`) that are not ours: the issue is taken. */
export function blockingPrs(linked: PrRef[], branch: string, owner = REPO_OWNER): PrRef[] {
	return linked.filter(
		(p) =>
			p.state === "OPEN" && !(p.headRefName === branch && p.headRepositoryOwner.login === owner)
	);
}

const CONVENTIONAL = new RegExp(`^(${TYPES.join("|")})(\\([^)]+\\))?!?: `);

/**
 * Draft PR title: the subject starts lowercase (pr-title.yml subjectPattern), at most 120 chars. An issue title
 * already in Conventional Commits form ("chore(deps): …") is the PR title as it is; "audit: …" names an area.
 */
export function prTitle(type: string, issueTitle: string): string {
	if (CONVENTIONAL.test(issueTitle)) return issueTitle.slice(0, 120);
	return `${type}: ${issueTitle.charAt(0).toLowerCase()}${issueTitle.slice(1)}`.slice(0, 120);
}

/**
 * The words of a title for the branch and the worktree folder: whole words, at most 18 characters. A longer folder
 * puts atlas's control socket (`<worktree>/.logs/atlas.sock`) past the 103 characters macOS allows.
 */
export function worktreeSlug(title: string): string {
	const words = title
		.toLowerCase()
		.replace(/`[^`]*`/g, (m) => m.slice(1, -1))
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.split("-");
	let slug = words[0].slice(0, 18);
	for (const word of words.slice(1)) {
		if (slug.length + word.length + 1 > 18) break;
		slug += `-${word}`;
	}
	return slug;
}

export interface Worktree {
	path: string;
	branch?: string;
}

/** `git worktree list --porcelain`, one entry per worktree (paths as git prints them). */
export async function worktrees(root: string): Promise<Worktree[]> {
	return (await $`git worktree list --porcelain`.cwd(root).text())
		.split(/\r?\n\r?\n/)
		.map((b) => ({
			path: b.match(/^worktree (.+)$/m)?.[1] ?? "",
			branch: b.match(/^branch refs\/heads\/(.+)$/m)?.[1],
		}))
		.filter((w) => w.path);
}

const samePath = (a: string, b: string) => {
	const real = (p: string) => (existsSync(p) ? realpathSync(p) : resolve(p));
	return real(a) === real(b);
};

/**
 * Remove an issue worktree after its PR merged or closed. Git for Windows defaults to
 * core.longpaths=false, so node_modules paths over MAX_PATH fail with "Filename too long" after git
 * has already deregistered the worktree, leaving it half deleted on disk (#103). It also exits 0
 * while leaving Bun's node_modules junctions (and their parent directories) behind (#133).
 */
export async function removeWorktree(root: string, path: string): Promise<void> {
	const rm = await $`git -c core.longpaths=true worktree remove ${path}`
		.cwd(root)
		.quiet()
		.nothrow();
	// Still registered: git refused (uncommitted changes, locked). Never delete someone's work.
	if (rm.exitCode !== 0 && (await worktrees(root)).some((w) => samePath(w.path, path)))
		throw new Error(rm.stderr.toString().trim());
	// Deregistered, so git found it clean: finish the delete. node:fs handles long paths and unlinks
	// links without following them; `rmdir /s` does the same on Windows if anything is left.
	rmSync(path, { recursive: true, force: true });
	if (existsSync(path) && process.platform === "win32")
		Bun.spawnSync(["cmd", "/d", "/c", "rmdir", "/s", "/q", `\\\\?\\${resolve(path)}`]);
	if (existsSync(path)) throw new Error(`${path} is still on disk after git deregistered it`);
}

/** `2169` or `#2169` as the number `gh` takes; undefined for anything else. */
export const issueNumber = (arg = ""): string | undefined => /^#?(\d+)$/.exec(arg)?.[1];

/** The issue number of `bun run <command> <arg>`; anything else ends the command. */
export const issueArg = (command: string, arg?: string): string =>
	issueNumber(arg) ??
	refuse(
		`${command} needs an issue number${arg ? `, not "${arg}"` : ""}: bun run ${command} 123 (--help for the rest)`
	);
