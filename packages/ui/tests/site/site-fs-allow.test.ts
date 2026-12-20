import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fsAllow } from "../../../../site/scripts/fs-allow.ts";

// The docs site's dev server refused the self-hosted fonts when bun installs from a global store: node_modules/<name>
// is a symlink out of the repo, and Vite only serves the repo. fsAllow adds the real directory of such a dependency.
const tmp = realpathSync(mkdtempSync(join(tmpdir(), "fs-allow-")));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function layout() {
	const repo = join(tmp, "repo");
	const site = join(repo, "site");
	const store = join(tmp, "store", "font@1", "node_modules", "font");
	const local = join(repo, "node_modules", ".bun", "kit@1", "node_modules", "kit");
	for (const d of [join(site, "node_modules"), store, local]) mkdirSync(d, { recursive: true });
	writeFileSync(
		join(site, "package.json"),
		JSON.stringify({ dependencies: { font: "1", kit: "1" }, devDependencies: { missing: "1" } })
	);
	symlinkSync(store, join(site, "node_modules", "font"));
	symlinkSync(local, join(site, "node_modules", "kit"));
	return { repo, site, store };
}

describe("site dev server fs.allow", () => {
	it("serves the repo and a dependency linked from a store outside it, nothing else", () => {
		const { repo, site, store } = layout();
		const allow = fsAllow(site);
		expect(allow[0]).toBe(repo);
		expect(allow).toContain(store);
		expect(allow).toHaveLength(2);
	});
});
