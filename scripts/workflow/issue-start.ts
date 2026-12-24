/** Decisions of `issue:start`: names, where the branch is pushed, the draft PR's body. */
import { existsSync } from "node:fs";
import { $ } from "bun";
import { REPO_OWNER } from "./issue-lib.ts";

export const UPSTREAM = `${REPO_OWNER}/ui`;
const UPSTREAM_URL = `https://github.com/${UPSTREAM}.git`;

/** `owner/repo` of a remote URL, https or ssh. */
const repoOf = (url = ""): string => /([^/:]+\/[^/]+?)(\.git)?\/?$/.exec(url)?.[1] ?? "";

/**
 * Where to push the issue branch. `origin` when it is the library's repository and the user can write to it;
 * else a fork: `origin` when it is one, or a remote the user owns. Undefined: there is no fork to push to.
 */
export function pushTarget(
	remotes: Record<string, string>,
	me: string,
	permission: string
): { remote: string; owner: string } | undefined {
	const ownerOf = (name: string) => repoOf(remotes[name]).split("/")[0];
	const origin = ownerOf("origin");
	if (origin.toLowerCase() !== REPO_OWNER)
		return origin ? { remote: "origin", owner: origin } : undefined;
	if (["ADMIN", "MAINTAIN", "WRITE"].includes(permission))
		return { remote: "origin", owner: REPO_OWNER };
	const mine = Object.keys(remotes).find((n) => ownerOf(n).toLowerCase() === me.toLowerCase());
	return mine ? { remote: mine, owner: ownerOf(mine) } : undefined;
}

/** Remote names and their push URLs. */
export async function remotes(root: string): Promise<Record<string, string>> {
	const out = await $`git remote -v`.cwd(root).text();
	return Object.fromEntries(
		[...out.matchAll(/^(\S+)\t(\S+) \(push\)$/gm)].map((m) => [m[1], m[2]])
	);
}

/** The issue's worktree and branch, from the library's main: a fork's own main may be old. */
export async function addWorktree(root: string, dir: string, branch: string, origin?: string) {
	const fromOrigin = repoOf(origin).toLowerCase() === UPSTREAM;
	await $`git fetch -q ${fromOrigin ? "origin" : UPSTREAM_URL} main`.cwd(root);
	if (existsSync(dir)) return;
	const exists =
		(await $`git rev-parse --verify --quiet ${branch}`.cwd(root).quiet().nothrow()).exitCode === 0;
	if (exists) await $`git worktree add ${dir} ${branch}`.cwd(root);
	// --no-track: tracking origin/main would make issue-land's plain `git push` refuse (#938); the
	// first `push -u` sets the branch's own upstream.
	else {
		const base = fromOrigin ? "origin/main" : "FETCH_HEAD";
		await $`git worktree add --no-track -b ${branch} ${dir} ${base}`.cwd(root);
	}
	await $`bun install --frozen-lockfile`.cwd(dir);
}

export const slug = (title: string) =>
	title
		.toLowerCase()
		.replace(/`[^`]*`/g, (m) => m.slice(1, -1))
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.split("-")
		.slice(0, 6)
		.join("-");

export const prBody = (n: string) =>
	[
		`Closes #${n}`,
		"",
		"## Regression test (written first)",
		"",
		"- [ ] Test reproduces the problem and **fails** on `main` (paste the failing output)",
		"- [ ] Same test **passes** with the fix",
		"",
		"## Change",
		"",
		"<!-- root cause and fix -->",
		"",
		"## Checklist",
		"",
		"- [ ] `bun run validate` passes",
		"- [ ] Changeset (`bun changeset`) if the published package changes",
		"- [ ] Docs updated if behavior or API changed",
	].join("\n");
