import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
	isNetworkFault,
	issueOfBranch,
	timeoutOnly,
} from "../../../../scripts/workflow/land-flow.ts";
import { includedPrs, runQueue } from "../../../../scripts/workflow/land-queue.ts";
import { rebaseOnto } from "../../../../scripts/workflow/land-rebase.ts";

const dirs: string[] = [];
afterAll(() => {
	for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const CATALOG = "site/src/demos/catalog.ts";
const RATCHET = "scripts/lint/size-ratchet.json";
const row = (id: number) => `\t{ id: "${id}", path: "a/${id}.svelte" },`;
const catalog = (...ids: number[]) => `export const rows = [\n${ids.map(row).join("\n")}\n];\n`;

/** A throwaway repository: `write` commits files, `git` runs there. */
function repo() {
	const dir = mkdtempSync(join(tmpdir(), "ca-land-"));
	dirs.push(dir);
	const git = (...args: string[]) => {
		const p = Bun.spawnSync(
			["git", "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args],
			{ cwd: dir, env: { ...process.env, GIT_DIR: undefined, GIT_WORK_TREE: undefined } }
		);
		if (p.exitCode !== 0) throw new Error(p.stderr.toString());
		return p.stdout.toString().trim();
	};
	const write = (files: Record<string, string>, message = "c") => {
		for (const [file, text] of Object.entries(files)) {
			mkdirSync(dirname(join(dir, file)), { recursive: true });
			writeFileSync(join(dir, file), text);
		}
		git("add", "-A");
		git("commit", "-qm", message);
		return git("rev-parse", "HEAD");
	};
	const read = (file: string) => readFileSync(join(dir, file), "utf8");
	git("init", "-q", "-b", "main");
	git("config", "user.name", "t");
	git("config", "user.email", "t@t");
	git("config", "commit.gpgsign", "false");
	write({
		"bun.lock": "0\n",
		[RATCHET]: '{ "a": 300 }\n',
		[CATALOG]: catalog(1),
		"src/a.ts": "one\n",
	});
	return { dir, git, write, read };
}

describe("land: rebase solves only what has one right answer", () => {
	it("keeps main's ceilings, both demo rows and goes on through every commit", () => {
		const r = repo();
		r.git("checkout", "-qb", "topic");
		r.write({ "bun.lock": "topic\n", [RATCHET]: '{ "a": 250 }\n' });
		r.write({ [CATALOG]: catalog(1, 3) });
		r.git("checkout", "-q", "main");
		r.write({ "bun.lock": "main\n", [RATCHET]: '{ "a": 200 }\n', [CATALOG]: catalog(1, 2) });
		r.git("checkout", "-q", "topic");
		expect(rebaseOnto(r.dir, "main")).toEqual({ ok: true });
		expect(r.read(RATCHET)).toBe('{ "a": 200 }\n');
		expect(r.read(CATALOG)).toBe(catalog(1, 2, 3));
	});

	it("aborts and names a hand-written conflict, and two demos with one id", () => {
		const r = repo();
		r.git("checkout", "-qb", "topic");
		const head = r.write({
			"src/a.ts": "topic\n",
			[CATALOG]: `${catalog(1, 2).replace("a/2", "a/x")}`,
		});
		r.git("checkout", "-q", "main");
		r.write({ "src/a.ts": "main\n", [CATALOG]: catalog(1, 2) });
		r.git("checkout", "-q", "topic");
		expect(rebaseOnto(r.dir, "main")).toEqual({ ok: false, manual: [CATALOG, "src/a.ts"] });
		expect(r.git("rev-parse", "HEAD")).toBe(head);
	});

	it("moves a stacked branch without replaying the parent that was squashed", () => {
		const r = repo();
		r.git("checkout", "-qb", "parent");
		r.write({ "src/a.ts": "parent\n" });
		const parent = r.write({ "src/a.ts": "parent 2\n" });
		r.git("checkout", "-qb", "child");
		r.write({ "src/b.ts": "child\n" });
		r.git("checkout", "-q", "main");
		r.write({ "src/a.ts": "parent 2\n" }, "squash of parent");
		r.git("checkout", "-q", "child");
		expect(rebaseOnto(r.dir, "main", parent)).toEqual({ ok: true });
		expect(r.git("rev-list", "--count", "main..HEAD")).toBe("1");
	});
});

describe("land: a row of PRs", () => {
	const steps = (log: string[], red: { gate?: string; ci?: string } = {}) => ({
		prepare: async (n: string, previous?: string) => {
			log.push(`prepare ${n} on ${previous ?? "main"}`);
			if (red.gate === n) throw new Error("validate is red");
		},
		merge: async (n: string) => {
			log.push(`merge ${n}`);
			return { head: `head-${n}`, sha: `sha-${n}` };
		},
		ci: async (sha: string) => {
			log.push(`ci ${sha}`);
			return red.ci === sha ? "https://ci/1" : undefined;
		},
	});

	it("rebases each on the previous one and ends when main's CI is green", async () => {
		const log: string[] = [];
		expect(await runQueue(["1", "2"], steps(log))).toEqual({ landed: ["1", "2"] });
		expect(log).toEqual([
			"prepare 1 on main",
			"merge 1",
			"ci sha-1",
			"prepare 2 on head-1",
			"merge 2",
			"ci sha-2",
		]);
	});

	it("stops at the first red one and prints the command that goes on", async () => {
		const log: string[] = [];
		const r = await runQueue(["1", "2", "3"], steps(log, { gate: "2" }));
		expect(r).toEqual({
			landed: ["1"],
			failed: { issue: "2", why: "validate is red", next: "bun run issue:land 2 3" },
		});
		expect(log).not.toContain("merge 2");
	});

	it("does not merge on a red main", async () => {
		const log: string[] = [];
		const r = await runQueue(["1", "2"], steps(log, { ci: "sha-1" }));
		expect(r.failed?.why).toContain("https://ci/1");
		expect(r.failed?.next).toBe("bun run issue:land 2");
		expect(log).not.toContain("merge 2");
	});
});

describe("land: what is worth another try", () => {
	const output = (...lines: string[]) => [
		{
			name: "tests (unit, DOM, SSR)",
			rerun: "bun run test packages/ui/tests/a.test.ts",
			output: lines.join("\n"),
		},
	];

	it("reruns tests that failed only because they ran out of time", () => {
		const timedOut = ["✗ a > b [5001.00ms]", "  ^ this test timed out after 5000ms."];
		expect(timeoutOnly(output(...timedOut))).toEqual(["packages/ui/tests/a.test.ts"]);
		expect(
			timeoutOnly(output(...timedOut, "✗ a > c [1.00ms]", "error: expect(x)"))
		).toBeUndefined();
		expect(timeoutOnly(output(...timedOut, "Unhandled error between tests"))).toBeUndefined();
		expect(
			timeoutOnly([{ name: "lint (oxlint + oxfmt)", rerun: "bun run lint", output: "" }])
		).toBeUndefined();
	});

	it("reads the issue of the branch a worktree is on (--here)", () => {
		expect(issueOfBranch("feat/2855-tooling")).toBe("2855");
		expect(issueOfBranch("main")).toBeUndefined();
	});

	it("knows a network fault from a refusal", () => {
		expect(isNetworkFault("fatal: unable to access: Could not resolve host: github.com")).toBe(
			true
		);
		expect(isNetworkFault("dial tcp: i/o timeout")).toBe(true);
		expect(isNetworkFault("Pull request is not mergeable")).toBe(false);
	});
});

describe("land: a batch PR", () => {
	it("closes the PRs its body includes, never itself", () => {
		const body = "Closes #1\n\nIncludes #12, #13\nIncludes: #14\nsee #15\nIncludes #20";
		expect(includedPrs(body, "20")).toEqual(["12", "13", "14"]);
	});
});
