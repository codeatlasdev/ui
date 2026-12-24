import { describe, expect, it } from "bun:test";
import { join } from "node:path";
import { DESCRIPTION } from "../../../../site/scripts/page-check.ts";

const DOCS = join(import.meta.dir, "../../../../site/src/content/docs");

/** Names in `{name}` of the running text that the page neither imports nor exports: MDX runs them, and the build stops there. */
function unknownNames(source: string): string[] {
	const text = source
		.replace(/^---\n[\s\S]*?\n---/, "")
		.replace(/^(```+|~~~+)[\s\S]*?^\1/gm, "")
		.replace(/(`+)(?!`)[\s\S]*?[^`]\1(?!`)/g, "")
		.replace(/"(?:\\.|[^"\\])*"/g, "");
	const known = new Set(["props", "frontmatter", "true", "false", "null"]);
	for (const [, names] of source.matchAll(/^import\s+([^"']+?)\s+from/gm))
		for (const name of names.match(/\w+(?=\s*(?:[,}]|$))/g) ?? []) known.add(name);
	for (const [, name] of source.matchAll(/^export\s+(?:const|function)\s+(\w+)/gm)) known.add(name);
	return [...text.matchAll(/(?<!=)\{([A-Za-z_]\w*)\}/g)]
		.map((m) => m[1])
		.filter((n) => !known.has(n));
}

describe("docs pages as MDX", () => {
	it("sees the inner backticks that end a code span early, and accepts a longer fence", () => {
		expect(unknownNames("`format={(s) => `${s}s`}` writes it")).toEqual(["s"]);
		expect(unknownNames("``format={(s) => `${s}s`}`` writes it")).toEqual([]);
		expect(unknownNames('import { a as b } from "x";\n\n{b} and {c}')).toEqual(["c"]);
	});

	it("runs no name that does not exist", async () => {
		const broken: string[] = [];
		for (const file of new Bun.Glob("**/*.mdx").scanSync(DOCS))
			for (const name of unknownNames(await Bun.file(join(DOCS, file)).text()))
				broken.push(`${file}: {${name}}`);
		expect(broken).toEqual([]);
	});

	it("describes every page in enough words for a search result", async () => {
		const short: string[] = [];
		for (const file of new Bun.Glob("**/*.mdx").scanSync(DOCS)) {
			const head = (await Bun.file(join(DOCS, file)).text()).split("\n---")[0];
			const text = head.match(/^description: *(.*)$/m)?.[1].replace(/^["']|["']$/g, "") ?? "";
			if (text.length < DESCRIPTION.min) short.push(`${file}: ${text}`);
		}
		expect(short).toEqual([]);
	});
});
