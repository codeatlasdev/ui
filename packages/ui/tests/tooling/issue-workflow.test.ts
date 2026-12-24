import { afterEach, describe, expect, it } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { $ } from "bun";
import { isGenerated } from "../../../../scripts/lib/generated-paths.ts";
import {
	blockingPrs,
	mainCheckout,
	ownPr,
	type PrRef,
	prTitle,
	removeWorktree,
	worktreeSlug,
	worktrees,
} from "../../../../scripts/workflow/issue-lib.ts";
import { pushTarget } from "../../../../scripts/workflow/issue-start.ts";
import {
	ciBlocker,
	landBlocker,
	manualConflicts,
	mergeGated,
} from "../../../../scripts/workflow/land-flow.ts";
import { holdLock } from "../../../../scripts/workflow/lock.ts";
import { API_PATHS } from "../../src/cli/agent-guide.ts";

// Real data from #87/#88: a first-time contributor opened PRs from a fork before `issue:start` ran.
const fork = (number: number, headRefName: string): PrRef => ({
	number,
	url: `https://github.com/codeatlasdev/ui/pull/${number}`,
	state: "OPEN",
	headRefName,
	headRepositoryOwner: { login: "FabioHAraujo" },
});
const ours = (number: number, headRefName: string): PrRef => ({
	...fork(number, headRefName),
	headRepositoryOwner: { login: "codeatlasdev" },
});

describe("prTitle", () => {
	// .github/workflows/pr-title.yml: subjectPattern ^(?![A-Z]).+$ (#238: "feat: CopyButton: …" failed).
	it("starts the subject lowercase so the PR title check passes", () => {
		const t = prTitle("feat", "CopyButton: icon-only form can't take an accessible name");
		expect(t).toBe("feat: copyButton: icon-only form can't take an accessible name");
		expect(t.slice("feat: ".length)).toMatch(/^(?![A-Z]).+$/);
	});
	it("caps the title at 120 characters", () => {
		expect(prTitle("fix", `a${"b".repeat(200)}`)).toHaveLength(120);
	});
	// #1912, #1913: "chore(deps): update…" became "fix: chore(deps): update…", a title with two types.
	it("keeps an issue title that is already a conventional commit", () => {
		expect(prTitle("fix", "chore(deps): update every dependency")).toBe(
			"chore(deps): update every dependency"
		);
		expect(prTitle("feat", "feat!: drop the v4 shims")).toBe("feat!: drop the v4 shims");
		expect(prTitle("fix", "Sheet: close button sits 2 px low")).toBe(
			"fix: sheet: close button sits 2 px low"
		);
	});
	// #2168: "audit: axe 4.14 …" passed as a conventional commit; pr-title.yml refused it and main got the subject.
	it("puts the type before an area that only looks like one", () => {
		expect(prTitle("fix", "audit: counts controls behind a modal")).toBe(
			"fix: audit: counts controls behind a modal"
		);
		expect(prTitle("feat", "cli(check): a new option")).toBe("feat: cli(check): a new option");
	});
});

describe("issue:start", () => {
	// A unix socket path holds 103 characters on macOS: atlas keeps its control socket in <worktree>/.logs.
	it("keeps the worktree name short enough for atlas to control it", () => {
		const slug = worktreeSlug("tooling: no shell scripts, everything on Bun, atlas end to end");
		expect(slug).toBe("tooling-no-shell");
		expect(`12345-${slug}`.length).toBeLessThanOrEqual(24);
		expect(worktreeSlug("`Sheet`: x")).toBe("sheet-x");
	});

	it("never adopts a fork PR that happens to use the same branch name (#90)", () => {
		const branch = "fix/87-theme-islands-a-scope-inside-a";
		expect(ownPr([fork(90, branch)], branch)).toBeUndefined();
		expect(ownPr([fork(90, branch), ours(95, branch)], branch)?.number).toBe(95);
	});

	it("does not adopt our own closed PR for the branch: a new one is opened (#938)", () => {
		const branch = "fix/836-receita-de-modal-popover-nativo-anima";
		const closed = { ...ours(839, branch), state: "CLOSED" };
		expect(ownPr([closed], branch)).toBeUndefined();
		expect(ownPr([closed, ours(937, branch)], branch)?.number).toBe(937);
	});

	it("stops when someone else already has an open PR linked to the issue (#89)", () => {
		const branch = "fix/88-unit-tests-fail-on-windows-path";
		expect(
			blockingPrs([fork(89, "fix/88-windows-unit-tests")], branch).map((p) => p.number)
		).toEqual([89]);
	});

	it("does not block on our own PR or on closed ones (re-running issue:start is idempotent)", () => {
		const branch = "fix/88-unit-tests-fail-on-windows-path";
		expect(blockingPrs([ours(91, branch), { ...fork(89, "x"), state: "CLOSED" }], branch)).toEqual(
			[]
		);
	});
});

// A repo with an issue worktree whose node_modules goes past Windows' MAX_PATH (260) and links
// packages from its store, like a real `bun install` does: Git for Windows ships with
// core.longpaths=false, and Bun links with directory junctions there (#133).
const tmp: string[] = [];
afterEach(() => {
	for (const d of tmp.splice(0)) rmSync(d, { recursive: true, force: true });
});

async function repoWithWorktree() {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "ca-issue-")));
	tmp.push(dir);
	const root = join(dir, "ui");
	const wt = join(dir, "ui-worktrees", "1-fix");
	await $`git init -q -b main ${root}`;
	writeFileSync(join(root, ".gitignore"), "node_modules/\n");
	await $`git add .gitignore`.cwd(root);
	await $`git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -q -m init`.cwd(root);
	await $`git worktree add -q -b fix/1-fix ${wt}`.cwd(root);
	let deep = join(wt, "node_modules");
	while (deep.length < 300) deep = join(deep, "@scope-with-a-long-name");
	mkdirSync(deep, { recursive: true });
	writeFileSync(join(deep, "index.js"), "");
	const pkg = join(wt, "node_modules", ".bun", "pkg@1.0.0", "node_modules", "pkg");
	mkdirSync(pkg, { recursive: true });
	writeFileSync(join(pkg, "index.js"), "");
	link(pkg, join(wt, "node_modules", "pkg"));
	link(pkg, join(wt, "packages", "ui", "node_modules", "pkg"));
	return { root, wt };
}

/** A directory link: a junction on Windows (what Bun creates), a symlink elsewhere. */
function link(target: string, path: string) {
	mkdirSync(join(path, ".."), { recursive: true });
	symlinkSync(target, path, process.platform === "win32" ? "junction" : "dir");
}

const listed = async (root: string, wt: string) =>
	(await worktrees(root)).some((w) => realpathSync(w.path) === realpathSync(wt));

describe("issue:done", () => {
	it("removes a worktree whose node_modules passes MAX_PATH (#103)", async () => {
		const { root, wt } = await repoWithWorktree();
		await removeWorktree(root, wt);
		expect(existsSync(wt)).toBe(false);
		expect((await worktrees(root)).map((w) => w.branch)).toEqual(["main"]);
	});

	it("finishes a removal git deregistered but left on disk (#103)", async () => {
		const { root, wt } = await repoWithWorktree();
		// What a failed `git worktree remove` leaves: no admin entry, directory still there.
		rmSync(join(root, ".git", "worktrees", "1-fix"), { recursive: true });
		await removeWorktree(root, wt);
		expect(existsSync(wt)).toBe(false);
	});

	it("deletes node_modules junctions and never follows one out (#133)", async () => {
		const { root, wt } = await repoWithWorktree();
		const outside = join(root, "..", "shared");
		mkdirSync(outside);
		writeFileSync(join(outside, "keep.txt"), "kept");
		link(outside, join(wt, "node_modules", "shared"));
		await removeWorktree(root, wt);
		expect(existsSync(wt)).toBe(false);
		expect(readFileSync(join(outside, "keep.txt"), "utf8")).toBe("kept");
	});

	it("issue.ts done removes the worktree and its branch, then clears the label", async () => {
		const { root, wt } = await repoWithWorktree();
		const { env, calls } = fakeGh(join(root, ".."), "MERGED");
		await $`bun ${ISSUE} done 1`.cwd(root).env(env).quiet();
		expect(existsSync(wt)).toBe(false);
		expect((await $`git branch --list fix/1-fix`.cwd(root).text()).trim()).toBe("");
		expect(calls()).toContain("issue edit 1 --remove-label in progress");
	});

	it("keeps a worktree with uncommitted work", async () => {
		const { root, wt } = await repoWithWorktree();
		writeFileSync(join(wt, "notes.md"), "draft");
		await expect(removeWorktree(root, wt)).rejects.toThrow();
		expect(readFileSync(join(wt, "notes.md"), "utf8")).toBe("draft");
		expect(await listed(root, wt)).toBe(true);
	});
});

const ISSUE = join(import.meta.dir, "../../../../scripts/workflow/issue.ts");

/** A `gh` on PATH that answers every call with `answer` and records its arguments. */
function fakeGh(dir: string, answer: string) {
	const bin = join(dir, "bin");
	const log = join(dir, "gh-calls.txt");
	mkdirSync(bin, { recursive: true });
	const script = join(bin, "gh.ts");
	writeFileSync(
		script,
		`import { appendFileSync } from "node:fs";\nappendFileSync(${JSON.stringify(log)}, process.argv.slice(2).join(" ") + "\\n");\nconsole.log(${JSON.stringify(answer)});\n`
	);
	writeFileSync(join(bin, "gh"), `#!/usr/bin/env bun\nimport ${JSON.stringify(script)};\n`, {
		mode: 0o755,
	});
	writeFileSync(join(bin, "gh.cmd"), `@bun "${script}" %*\r\n`);
	return {
		env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` },
		calls: () => (existsSync(log) ? readFileSync(log, "utf8") : ""),
	};
}

describe("holdLock", () => {
	it("a second holder stops at once and names the first (two issue:start of one issue)", async () => {
		const { root, wt } = await repoWithWorktree();
		// The holder is this (live) process; the second claim comes from a worktree, as a second `start` would.
		const release = holdLock(root, "issue-start-1");
		expect(() => holdLock(wt, "issue-start-1")).toThrow(`pid ${process.pid}`);
		release();
		holdLock(wt, "issue-start-1")();
	});

	it("takes over a lock whose process is gone", async () => {
		const { root } = await repoWithWorktree();
		const gone = Bun.spawn(["bun", "-e", ""]);
		await gone.exited;
		const lock = join(root, ".git", "ca-issue-start-1.lock");
		mkdirSync(lock);
		writeFileSync(join(lock, "pid"), String(gone.pid));
		holdLock(root, "issue-start-1")();
		expect(existsSync(lock)).toBe(false);
	});
});

/** A land's merge against a scripted GitHub: `answers` are the merge results in order, `moved` when main moves. */
function landing(answers: string[], moved: boolean[] = []) {
	const log: string[] = [];
	return {
		log,
		steps: {
			merge: () => {
				const err = answers[log.filter((l) => l === "merge").length] ?? "";
				log.push("merge");
				return { ok: err === "", err };
			},
			mainMoved: () => moved[log.filter((l) => l === "merge").length - 1] ?? false,
			regate: () => void log.push("regate"),
			wait: async () => {},
		},
	};
}

describe("issue-land merge (#1878)", () => {
	const moved = "Base branch was modified. Review and try the merge again.";

	it("re-runs the gate before merging again when main moved", async () => {
		const { log, steps } = landing([moved, ""], [true]);
		await mergeGated(steps);
		expect(log).toEqual(["merge", "regate", "merge"]);
	});

	it("merges again only after the new gate ended", async () => {
		const { log, steps } = landing([moved, ""], [true]);
		const regate = async () => {
			await Bun.sleep(0);
			log.push("regate");
		};
		await mergeGated({ ...steps, regate });
		expect(log).toEqual(["merge", "regate", "merge"]);
	});

	it("retries without a new gate when main did not move", async () => {
		const { log, steps } = landing([moved, ""], [false]);
		await mergeGated(steps);
		expect(log).toEqual(["merge", "merge"]);
	});

	it("stops at once on a refusal a retry cannot clear, naming it", async () => {
		const red = 'Required status check "unit (3/6)" is failing.';
		const { log, steps } = landing([red]);
		await expect(mergeGated(steps)).rejects.toThrow('"unit (3/6)" is failing');
		expect(log).toEqual(["merge"]);
	});

	it("gives up after the last attempt", async () => {
		const { steps } = landing([moved, moved, moved, moved]);
		await expect(mergeGated(steps)).rejects.toThrow("refused 4 times");
	});

	it("a conflict in a hand-written file stops the land, a generated one does not", () => {
		expect(
			manualConflicts(["site/public/api/v1/catalog.json", "packages/ui/src/lib/index.ts"])
		).toEqual(["packages/ui/src/lib/index.ts"]);
	});
});

describe("issue-land preflight (#2159)", () => {
	const src = "packages/ui/src/lib/index.ts";

	it("refuses uncommitted work and a branch with nothing in it, naming the files", () => {
		expect(landBlocker({ dirty: [src], changed: [] })).toContain(src);
		expect(landBlocker({ dirty: [], changed: [] })).toContain("changes nothing");
	});

	it("lets a branch with changes land, also with stale generated files", () => {
		expect(landBlocker({ dirty: [], changed: [src] })).toBeUndefined();
		expect(landBlocker({ dirty: ["bun.lock"], changed: [src] })).toBeUndefined();
	});
});

describe("issue:land", () => {
	// Run from a worktree's copy of the script, the land must still clean up from the main checkout: from inside the
	// worktree it removes, `issue.ts done` fails with `getcwd ENOENT` (#1326).
	it("resolves the main checkout from inside a worktree (#1326)", async () => {
		const { root, wt } = await repoWithWorktree();
		expect(mainCheckout(wt)).toBe(root);
		expect(mainCheckout(root)).toBe(root);
	});

	// With --delete-branch, gh switches the issue worktree to main (already checked out in the main
	// checkout) and deletes the local branch (checked out in the worktree): it fails after the merge,
	// and `issue.ts done` never runs (#103).
	it("merges without gh's local branch cleanup (#103)", () => {
		const src = readFileSync(
			join(import.meta.dir, "../../../../scripts/workflow/land-merge.ts"),
			"utf8"
		);
		const merges = src.split("\n").filter((l) => l.includes('"pr", "merge"'));
		expect(merges).toHaveLength(1);
		expect(merges[0]).not.toContain("--delete-branch");
	});

	// The files the land rebuilds instead of merging (#241): css-api.md is hand-written (a picked side
	// dropped #237's .ca-install rows); the demo catalog output and DEMOS.md stopped every rebase.
	const generated = isGenerated;
	// One list (#653): every path a manifest run writes into the tree is accepted by `isGenerated`, the list the land
	// reads, so a new generated output cannot be left out of it (and `release.ts` stages whatever the manifest wrote).
	it("accepts every path the manifest writes into the tree (#653)", async () => {
		const { TREE_OUTPUTS } = await import("../../scripts/build-manifest.ts");
		for (const out of TREE_OUTPUTS) {
			// a directory stands for the files under it: probe a file the manifest really writes there
			const probe = out.endsWith("/")
				? `${out}${out.includes("gallery") ? "001.md" : API_PATHS.catalog}`
				: out;
			expect(generated(probe), probe).toBe(true);
		}
	});

	it("rebuilds generated files and never picks a side of hand-written ones (#241)", () => {
		for (const p of [
			"bun.lock",
			".agents/skills/codeatlas-ui/references/components/Button.md",
			".agents/skills/codeatlas-ui/references/exports/root-utils.md",
			".agents/skills/codeatlas-ui/references/components.md",
			".agents/skills/codeatlas-ui/references/rules.md",
			".agents/skills/codeatlas-ui/references/tokens.md",
			".agents/skills/codeatlas-ui/references/demos.md",
			"packages/ui/components.json",
			"site/public/api/v1/catalog.json",
			"site/public/api/v1/en/e/237.txt",
		])
			expect(generated(p)).toBe(true);
		for (const p of [
			".agents/skills/codeatlas-ui/SKILL.md",
			".agents/skills/codeatlas-ui/playbooks/build-screen.md",
			".agents/skills/codeatlas-ui/references/layout.md",
			"docs/css-api.md",
			"site/src/demos/catalog.ts",
			"packages/ui/src/lib/index.ts",
		])
			expect(generated(p)).toBe(false);
	});
});

// #2176 was merged 33 s after its CI failed: the local gate read files that git ignored.
describe("ciBlocker", () => {
	const at = (conclusion: string, url = "https://ci/1") => ({ conclusion, url });

	it("stops a land whose CI has failed and names the run (#2182)", () => {
		expect(ciBlocker([at("failure")])).toContain("https://ci/1");
		expect(ciBlocker([at("timed_out")])).toContain("https://ci/1");
	});
	it("never waits: a run that is missing, still going or cancelled does not stop it", () => {
		for (const runs of [[], [at("")], [at("cancelled")], [at("success")]])
			expect(ciBlocker(runs)).toBeUndefined();
	});
	it("judges the newest run of the commit, the first that gh lists", () => {
		expect(ciBlocker([at("success", "https://ci/2"), at("failure")])).toBeUndefined();
	});
});

describe("issue:start from a fork", () => {
	const UP = "https://github.com/codeatlasdev/ui.git";
	const MINE = "git@github.com:ada/ui.git";

	it("pushes to origin when the user can write to the library's repository", () => {
		expect(pushTarget({ origin: UP }, "ada", "WRITE")).toEqual({
			remote: "origin",
			owner: "codeatlasdev",
		});
	});

	it("pushes to the fork: origin itself, or a second remote beside the upstream", () => {
		expect(pushTarget({ origin: MINE, upstream: UP }, "ada", "READ")).toEqual({
			remote: "origin",
			owner: "ada",
		});
		expect(pushTarget({ origin: UP, fork: "https://github.com/Ada/ui" }, "ada", "READ")).toEqual({
			remote: "fork",
			owner: "Ada",
		});
		// A maintainer who cloned a fork still works from it.
		expect(pushTarget({ origin: MINE }, "ada", "ADMIN")?.owner).toBe("ada");
	});

	it("has no target without write access and without a fork", () => {
		const other = "https://github.com/bob/ui.git";
		expect(pushTarget({ origin: UP, bob: other }, "ada", "READ")).toBeUndefined();
		expect(pushTarget({ origin: UP }, "ada", "TRIAGE")).toBeUndefined();
	});

	it("knows its own pull request by the fork's owner", () => {
		const pr = {
			number: 1,
			url: "u",
			state: "OPEN",
			headRefName: "fix/1-a",
			headRepositoryOwner: { login: "ada" },
		};
		expect(ownPr([pr], "fix/1-a", "ada")).toEqual(pr);
		expect(blockingPrs([pr], "fix/1-a", "ada")).toEqual([]);
		expect(blockingPrs([pr], "fix/1-a")).toEqual([pr]);
	});
});
