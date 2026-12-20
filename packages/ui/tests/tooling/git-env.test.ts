import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";

// #1637 (first seen in #1013): a git hook (pre-push runs the affected unit tests) exports GIT_DIR, GIT_INDEX_FILE
// and friends, and they beat `cwd`, so a test's `git init`/`commit` in a temp directory wrote to the repository
// of the hook: it pushed a commit deleting the tree and set core.bare in the shared config. The unit preload
// clears every GIT_* for the whole suite, so no test has to remember to.

const ROOT = join(import.meta.dir, "../../../..");
const outer = mkdtempSync(join(tmpdir(), "ca-git-outer-"));
afterAll(() => rmSync(outer, { recursive: true, force: true }));

const head = async () => (await $`git rev-list --all --count`.cwd(outer).text()).trim();

describe("the unit suite never reaches the repository of a surrounding git hook", () => {
	it("a fixture that inits and commits leaves the outer repository as it was", async () => {
		await $`git init -q -b main ${outer}`.quiet();
		await $`git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -q --allow-empty -m outer`
			.cwd(outer)
			.quiet();
		const before = await head();
		const env = {
			...process.env,
			GIT_DIR: join(outer, ".git"),
			GIT_INDEX_FILE: join(outer, ".git/index"),
		};
		const child = Bun.spawnSync(["bun", "test", "./packages/ui/tests/tooling/git-env.probe.ts"], {
			cwd: ROOT,
			env,
			timeout: 30_000,
		});
		const out = child.stdout.toString() + child.stderr.toString();
		expect(out).toContain("1 pass");
		expect(child.exitCode).toBe(0);
		expect(await head()).toBe(before);
		expect((await $`git config --get core.bare`.cwd(outer).text()).trim()).toBe("false");
	}, 40_000);
});
