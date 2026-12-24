import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { changelogSection } from "../../../../scripts/release/release-meta.ts";
import { buildReleaseFile } from "../../scripts/changelog-markdown.ts";
import { fixesOf } from "../../src/cli/issue-fixes.ts";

// #2834: `workarounds` and `get_issue_fix` read the release notes. The page of a release is written by hand and cites
// a part of what shipped, so every number its CHANGELOG section cites must be in the notes too. This is the release gate.
const changelog = readFileSync(join(import.meta.dir, "../../CHANGELOG.md"), "utf8");
const file = buildReleaseFile();
const offline = (() => {
	throw new Error("offline");
}) as unknown as typeof fetch;

describe("every issue the CHANGELOG cites is in its release (#2834)", () => {
	for (const version of ["5.2.0", "5.1.0"])
		it(version, async () => {
			const cited = [
				...new Set(
					[...changelogSection(changelog, version).matchAll(/\(#(\d+)\b/g)].map((m) => Number(m[1]))
				),
			];
			const { found } = await fixesOf(cited, { ...file, versions: [version] }, offline);
			expect(cited.filter((n) => !found.has(n))).toEqual([]);
		});
});
