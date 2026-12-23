import { describe, expect, it } from "bun:test";
import { findRanges } from "../../src/lib/components/FindBar/find-text.js";

// #2353: matching ignores case and accents, and the positions are those of the original text.
describe("findRanges (#2353)", () => {
	const hits = (text: string, query: string) =>
		findRanges(text, query).map(([a, b]) => text.slice(a, b));

	it("ignores case and accents, composed or not", () => {
		expect(hits("São, SAO, sa\u0303o", "sao")).toEqual(["São", "SAO", "sa\u0303o"]);
		expect(hits("Joao", "João")).toEqual(["Joao"]);
		expect(hits("😀 café", "cafe")).toEqual(["café"]);
	});

	it("does not overlap, and an empty query finds nothing", () => {
		expect(hits("aaaa", "aa")).toEqual(["aa", "aa"]);
		expect(hits("abc", "  ")).toEqual([]);
	});
});
