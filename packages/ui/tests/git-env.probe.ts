import { expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";

// Run by git-env.test.ts in a child `bun test` started with GIT_DIR and GIT_INDEX_FILE pointing at another
// repository, the way a git hook starts the suite (#1637). Not a `*.test.ts`: the suite never runs it alone.

it("a temp-repo fixture under a git hook stays in its own repository", async () => {
	const leaked = Object.keys(process.env).filter(
		(k) => k.startsWith("GIT_DIR") || k === "GIT_INDEX_FILE"
	);
	const dir = mkdtempSync(join(tmpdir(), "ca-git-env-"));
	await $`git init -q -b main ${dir}`.quiet();
	writeFileSync(join(dir, "probe.txt"), "probe\n");
	await $`git add probe.txt`.cwd(dir).quiet();
	await $`git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -q -m probe`
		.cwd(dir)
		.quiet();
	expect((await $`git log --format=%s`.cwd(dir).text()).trim()).toBe("probe");
	expect(leaked).toEqual([]);
});
