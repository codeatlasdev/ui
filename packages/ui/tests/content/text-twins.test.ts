import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { mdxToMarkdown } from "../../scripts/mdx-to-markdown.ts";

const DOCS = join(import.meta.dir, "../../../../site/src/content/docs");
const pages = readdirSync(DOCS, { recursive: true, encoding: "utf8" }).filter((f) =>
	f.endsWith(".mdx")
);

describe("the text twin of a page keeps what the page shows (#2310)", () => {
	it("writes one-line tabs as the commands to choose from", () => {
		const mdx = `<CodeGroup sync="pm" tabs={[{ label: "bun", code: "bun add x" }, { label: "npm", code: "npm i x" }]} />`;
		expect(mdxToMarkdown(mdx)).toBe("`bun add x` or `npm i x`");
	});

	it("writes longer tabs as labelled fences, tags and escapes included", () => {
		const mdx = [
			"Before.",
			"",
			"<CodeGroup tabs={[",
			'  { label: "Config", lang: "json", code: "{\\n  \\"a\\": 1\\n}" },',
			'  { label: "Svelte", lang: "svelte", code: `<script>',
			"  const a = \\`x\\`;",
			"</script>",
			"<img src={a} />` },",
			"]} />",
			"",
			"After.",
		].join("\n");
		expect(mdxToMarkdown(mdx)).toBe(
			[
				"Before.",
				"",
				"**Config**",
				"",
				"```json",
				"{",
				'  "a": 1',
				"}",
				"```",
				"",
				"**Svelte**",
				"",
				"```svelte",
				"<script>",
				"  const a = `x`;",
				"</script>",
				"<img src={a} />",
				"```",
				"",
				"After.",
			].join("\n")
		);
	});

	it("writes a link card as a link", () => {
		expect(mdxToMarkdown(`<LinkCard title="Theming" href="/t/" description="One object." />`)).toBe(
			"- [Theming](/t/): One object."
		);
	});

	it("loses no link card and no install command of the docs", () => {
		const lost = pages.flatMap((page) => {
			const mdx = readFileSync(join(DOCS, page), "utf8");
			const twin = mdxToMarkdown(mdx);
			const shown = [
				...mdx.matchAll(/<LinkCard\b[^>]*\bhref="([^"]+)"/g),
				...mdx.matchAll(/label: "bun", code: "([^"]+)"/g),
			].map((m) => JSON.parse(`"${m[1]}"`));
			return shown.filter((s) => !twin.includes(s)).map((s) => `${page}: ${s}`);
		});
		expect(lost).toEqual([]);
	});
});
