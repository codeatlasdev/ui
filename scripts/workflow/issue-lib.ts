/** Decisions and git helpers of scripts/workflow/issue.ts (tests: packages/ui/tests/tooling/issue-workflow.test.ts). */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { $ } from "bun";

export const REPO_OWNER = "codeatlasdev";

/** The `.git` directory every worktree of the repository `dir` belongs to shares. */
function gitCommonDir(dir: string): string {
	const common = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
		cwd: dir,
		encoding: "utf8",
	}).stdout.trim();
	if (!common) throw new Error(`${dir} is not inside a git repository`);
	return common;
}

/** The main checkout of the repository `dir` belongs to, also when `dir` is one of its worktrees (#1326). */
export function mainCheckout(dir: string): string {
	return realpathSync(dirname(gitCommonDir(dir)));
}

const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return (e as NodeJS.ErrnoException).code === "EPERM";
	}
};

/**
 * Hold the lock `name` until this process exits (or the returned release runs). It lives in the git common dir, so
 * every worktree sees it: a second `issue:start` of one issue stops at once instead of racing the first to a PR (#1879).
 * A lock whose process is gone (killed, crashed) is taken over; a live one throws, naming its pid.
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
		// No pid yet: the holder is between its mkdir and its write, so it is alive.
		const pid = Number(existsSync(join(lock, "pid")) ? readFileSync(join(lock, "pid"), "utf8") : 0);
		if (pid && !alive(pid)) rmSync(lock, { recursive: true, force: true });
		else throw new Error(`${name} is already running (pid ${pid || "starting"}); lock: ${lock}`);
	}
	writeFileSync(join(lock, "pid"), String(process.pid));
	const release = () => rmSync(lock, { recursive: true, force: true });
	process.once("exit", release);
	return release;
}

export interface PrRef {
	number: number;
	url: string;
	state: string;
	headRefName: string;
	headRepositoryOwner: { login: string };
	author?: { login: string };
}

/** Our PR for a branch: same head name AND opened from this repository (a fork can reuse the slug). */
export function ownPr(prs: PrRef[], branch: string): PrRef | undefined {
	// Only an open PR is current: a closed one (#839) would leave the branch unpushed and PR-less (#938).
	return prs.find(
		(p) =>
			p.state === "OPEN" && p.headRefName === branch && p.headRepositoryOwner.login === REPO_OWNER
	);
}

/** Open PRs already linked to the issue (`Closes #n`) that are not ours: the issue is taken. */
export function blockingPrs(linked: PrRef[], branch: string): PrRef[] {
	return linked.filter(
		(p) =>
			p.state === "OPEN" &&
			!(p.headRefName === branch && p.headRepositoryOwner.login === REPO_OWNER)
	);
}

const CONVENTIONAL = /^[a-z]+(\([^)]+\))?!?: /;

/**
 * Draft PR title: the subject starts lowercase (pr-title.yml subjectPattern), at most 120 chars. An issue title
 * already in Conventional Commits form ("chore(deps): …") is the PR title as it is.
 */
export function prTitle(type: string, issueTitle: string): string {
	if (CONVENTIONAL.test(issueTitle)) return issueTitle.slice(0, 120);
	return `${type}: ${issueTitle.charAt(0).toLowerCase()}${issueTitle.slice(1)}`.slice(0, 120);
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
