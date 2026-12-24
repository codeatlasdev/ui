import { describe, expect, it } from "bun:test";
import { parseBlocks, splitBlocks } from "../../src/lib/markdown/parse.js";

// A comment or a model's answer decides what this parser reads, often on a server: no text may cost more than its length.
const LONG: [string, string][] = [
	["a fence line that ends in a backtick", `${"~".repeat(4_000)}\``],
	["a heading of blanks and a line separator", `#${"\t".repeat(2_500)}\u2028x`],
	["a list item of blanks and a line separator", `-${" ".repeat(60_000)}\u2028x`],
	["underscores that open and never close", "_a ".repeat(30_000)],
	["stars that open and never close", "*a **b ".repeat(12_000)],
	["brackets that never close", "[".repeat(60_000)],
	["brackets that close and lead nowhere", "[".repeat(40_000) + "]".repeat(40_000)],
	["links that never end", "[a](".repeat(30_000)],
	["an address and its closing brackets", `http://a.co/${")".repeat(40_000)}`],
	["addresses that are none", "http://[".repeat(12_000)],
	["a paragraph of many lines", "a\n".repeat(60_000)],
	["emphasis inside emphasis", "*a _b ".repeat(5_000) + "_ *".repeat(5_000)],
	["quotes inside quotes", ">".repeat(20_000)],
	["lists inside lists", "+ ".repeat(20_000)],
	[
		"code marks of every length",
		Array.from({ length: 400 }, (_, n) => "`".repeat(400 - n)).join(" "),
	],
	["a run of stars", "*".repeat(60_000)],
	["line breaks", "a  \n".repeat(30_000)],
	["links inside links", "[".repeat(15_000) + "a" + "](u)".repeat(15_000)],
	[
		"a wide table of short rows",
		`|${"a|".repeat(3_000)}\n|${"-|".repeat(3_000)}\n${"|b\n".repeat(3_000)}`,
	],
	["a long fence and many lines", `${"~".repeat(3_000)}\n${"~~\n".repeat(30_000)}`],
];

describe("nesting has an end", () => {
	it("what lies deeper than 32 levels stays as it was written", () => {
		const depth = (source: string) =>
			JSON.stringify(parseBlocks(source)).split('"t":"quote"').length - 1;
		expect(depth(`${">".repeat(30)} a`)).toBe(30);
		expect(depth(`${">".repeat(4_000)} a`)).toBe(33);
		expect(JSON.stringify(parseBlocks(`${">".repeat(40)} deep`))).toContain('>>>>>>> deep"');
	});
});

describe("a text costs its length", () => {
	for (const [name, source] of LONG)
		for (const heal of [false, true])
			it(`${name}${heal ? ", while it streams" : ""}`, () => {
				const start = performance.now();
				for (const piece of splitBlocks(source)) parseBlocks(piece, heal);
				// Milliseconds when the cost is linear; the margin is for a loaded machine.
				expect(performance.now() - start).toBeLessThan(1_000);
			});
});
