import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { groupChangesets, parseChangesets } from "../../../../site/src/lib/changelog/changesets.ts";
import { mergeReleases } from "../../../../site/src/lib/changelog/merge.ts";

const ROOT = join(import.meta.dir, "../../../..");
const POSTS = join(ROOT, "site/src/content/changelog");

const SECTION = [
	"### Minor Changes",
	"",
	"- abc1234: New: `AgentChat` from `@codeatlasdev/ui/chat`.",
	"",
	"  A second paragraph.",
	"  Migration: v5-chat",
	"",
	"### Patch Changes",
	"",
	"- def5678: `Dialog`: closes at the first press.",
	"- 0a1b2c3: Something no rule names.",
].join("\n");

describe("the changesets of a release (#2894)", () => {
	test("each entry keeps its paragraphs, without the hash and the line for the tools", () => {
		expect(parseChangesets(SECTION)).toEqual([
			{
				kind: "feat",
				text: "New: `AgentChat` from `@codeatlasdev/ui/chat`.\n\nA second paragraph.",
			},
			{ kind: "fix", text: "`Dialog`: closes at the first press." },
			{ kind: "fix", text: "Something no rule names." },
		]);
	});

	test("grouping loses no entry, the unknown one included", () => {
		const groups = groupChangesets(SECTION);
		expect(groups.map((g) => g.label)).toEqual([
			"AI chat",
			"Overlays and feedback",
			"Other components",
		]);
		expect(groups.flatMap((g) => g.changes)).toHaveLength(3);
	});
});

describe("a version that never reached npm (#2894)", () => {
	const post = {
		version: "9.1.1",
		date: "2026-01-02",
		headline: "Real",
		description: "",
		lede: "",
		hero: "generic",
		highlights: [],
		headlineNumbers: [],
		behaviour: [],
		carries: ["9.1.0"],
	};
	const pages = mergeReleases({
		posts: { "9.1.1": post },
		data: {},
		changelog: { "9.1.1": "### Patch Changes\n\n- abc1234: one", "9.1.0": SECTION, "9.0.0": "" },
	});

	test("has no page, and its changes are on the page that carries it", () => {
		expect(pages.map((p) => p.version)).toEqual(["9.1.1", "9.0.0"]);
		expect(pages[0]?.counts).toEqual({ changes: 4, features: 1, fixes: 3, prs: 0, changesets: 4 });
	});

	test("its old address leads to the release that carries it", () => {
		const rules = readFileSync(join(ROOT, "site/public/_redirects"), "utf8").split("\n");
		const carried = readdirSync(POSTS).flatMap((file) => {
			const list = /^carries: (\[.*\])$/m.exec(readFileSync(join(POSTS, file), "utf8"))?.[1];
			return (JSON.parse(list ?? "[]") as string[]).map((from) => [from, file.replace(".mdx", "")]);
		});
		expect(carried).toContainEqual(["5.3.0", "5.3.1"]);
		for (const [from, to] of carried) {
			for (const slash of ["", "/"])
				expect(rules).toContain(`/changelog/${from}${slash} /changelog/${to}/ 301`);
			expect(rules).toContain(`/llms/changelog/${from}.txt /llms/changelog/${to}.txt 301`);
		}
	});
});
