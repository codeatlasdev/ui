import { expect, it } from "bun:test";

const DOCS = new URL("../../../../site/src/content/docs/", import.meta.url).pathname;
/** A line of the page holds about 80 characters: a longer chip breaks in the middle of its sentence. */
const LONGEST = 80;
const COMMAND = /^(bunx?|npx|npm|pnpm|git|claude) /;

/** Inline code of running text: not a fence, a table, a component's props or the front matter. */
function* inlineCode(source: string) {
	let fence = false;
	for (const [at, line] of source.split("\n").entries()) {
		if (/^\s*(```|~~~)/.test(line)) fence = !fence;
		else if (!fence && !/^\s*([|<{"]|description:|title:)/.test(line))
			for (const [, , code] of line.matchAll(/(`+)(.+?)\1/g)) yield { at: at + 1, code };
	}
}

it("shows a snippet to copy as a block, not squeezed into a sentence", async () => {
	const squeezed: string[] = [];
	for (const file of new Bun.Glob("**/*.mdx").scanSync(DOCS))
		for (const { at, code } of inlineCode(await Bun.file(DOCS + file).text()))
			if (
				code.length > LONGEST ||
				(code.length > 60 && COMMAND.test(code)) ||
				/;\s*import /.test(code)
			)
				squeezed.push(`${file}:${at} ${code}`);
	expect(squeezed).toEqual([]);
});
