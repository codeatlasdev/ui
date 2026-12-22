import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// An agent runs the commands and opens the paths the contributor docs name. Eight stale ones were found at once
// (#1910: `test:changed`, `test:bench`, `scripts/size-limit.ts`, …), so the docs are checked against the repo.
const ROOT = join(import.meta.dir, "../../../..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const scriptsOf = (dir: string) =>
	new Set(Object.keys(JSON.parse(read(join(dir, "package.json"))).scripts ?? {}));
const SCRIPTS: Record<string, Set<string>> = {
	".": scriptsOf("."),
	"packages/ui": scriptsOf("packages/ui"),
	site: scriptsOf("site"),
};
const DOCS = [
	"AGENTS.md",
	"CONTRIBUTING.md",
	"README.md",
	"docs/library-guide.md",
	"docs/css-api.md",
	"docs/component-css.md",
	"docs/gallery-index.md",
	"docs/evidence-rules.md",
];

/** Inline code spans and fenced code of a markdown file. */
const code = (md: string) => [
	...[...md.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map((m) => m[1]),
	...[...md.replace(/^```[^\n]*\n[\s\S]*?^```/gm, "").matchAll(/`([^`\n]+)`/g)].map((m) => m[1]),
];

// Every agent session loads AGENTS.md whole. It was 47 kB, a third of it about one kind of task (#2175): what applies
// to some changes only goes in a file under docs/, with a row in "Read before you touch". The cap is never raised.
it("AGENTS.md stays under the cap and links every contributor guide", () => {
	const md = read("AGENTS.md");
	expect(Buffer.byteLength(md)).toBeLessThanOrEqual(34_500);
	const guides = readdirSync(join(ROOT, "docs")).filter((f) => f.endsWith(".md"));
	expect(guides.filter((f) => !md.includes(`](docs/${f})`))).toEqual([]);
});

describe("contributor docs name only what exists", () => {
	for (const doc of DOCS) {
		const spans = code(read(doc));

		it(`${doc}: every \`bun run\` script exists`, () => {
			const missing = spans.flatMap((s) =>
				[...s.matchAll(/\bbun run (?:--cwd (\S+) )?([a-z][\w:-]*)/g)]
					.map(([, cwd = ".", name]) => [cwd.replace(/\/$/, ""), name] as const)
					.filter(([cwd, name]) => SCRIPTS[cwd] && !SCRIPTS[cwd].has(name))
					.map(([cwd, name]) => `${cwd}: ${name}`)
			);
			expect(missing).toEqual([]);
		});

		// Thirteen citations (`tests/unit-suite.test.ts`, …) led nowhere (#2173): a path from the root, or a glob that matches.
		it(`${doc}: every test file is named by its path from the root`, () => {
			const missing = spans
				.flatMap(
					(s) => s.match(/(?<![\w./*-])[\w./*-]*tests\/[\w./*-]+\.(?:ts|js|svelte)\b/g) ?? []
				)
				.filter((s) => new Bun.Glob(s).scanSync({ cwd: ROOT }).next().done);
			expect(missing).toEqual([]);
		});

		it(`${doc}: every repo path exists`, () => {
			const missing = spans
				.filter((s) => /^(scripts|packages|site|docs|\.github|\.agents|plugins)\/[\w./-]+$/.test(s))
				// dist/ is build output: named in the docs, absent from a fresh clone.
				.filter((s) => !s.includes("...") && !/(^|\/)dist(\/|$)/.test(s))
				.filter((s) => !existsSync(join(ROOT, s)));
			expect(missing).toEqual([]);
		});
	}
});
