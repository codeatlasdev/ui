import { afterEach, describe, expect, it } from "bun:test";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { unitTestEnv } from "../../../../scripts/test/unit-tests.ts";

// #1976: pushed from a worktree, git hands the pre-push hook GIT_DIR=<repo>/.git/worktrees/<name>. The unit tests the
// hook (and `validate`, and `bun run test`) start get `{ ...process.env, ...unitTestEnv() }`: a test that builds a
// temporary repository must reach that repository, not the one the push came from.
const tmp: string[] = [];
afterEach(() => {
	for (const d of tmp.splice(0)) rmSync(d, { recursive: true, force: true });
});
const repo = async () => {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "ca-env-")));
	tmp.push(dir);
	await $`git init -q ${dir}`;
	return dir;
};

describe("unit test environment (#1976)", () => {
	it("a temporary repository stays itself under a hook's GIT_DIR", async () => {
		const pushedFrom = await repo();
		const temp = await repo();
		const env = {
			...process.env,
			GIT_DIR: join(pushedFrom, ".git"),
			GIT_WORK_TREE: pushedFrom,
			GIT_INDEX_FILE: join(pushedFrom, ".git", "index"),
			...unitTestEnv(),
		};
		const common = await $`git rev-parse --path-format=absolute --git-common-dir`
			.cwd(temp)
			.env(env)
			.text();
		expect(common.trim()).toBe(join(temp, ".git"));
	});
});
