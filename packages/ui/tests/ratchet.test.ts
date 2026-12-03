import { describe, expect, it } from "bun:test";
import { checkSizeRatchet, counted, lowerCeilings } from "../../../scripts/size-ratchet.ts";

// #1690: a new file is held to the codeatlas-dx limits, an old long one may only shrink.
const C = "packages/ui/src/lib/components/X/X.svelte";
const M = "packages/ui/src/lib/utils/x.ts";
const S = "packages/ui/src/lib/stores/x.svelte.ts";

describe("size ratchet (#1690)", () => {
	it("a new file over its limit fails, at the limit passes (component 200, module 150, store 80)", () => {
		expect(checkSizeRatchet({ [C]: 201, [M]: 151, [S]: 81 }, {})).toHaveLength(3);
		expect(checkSizeRatchet({ [C]: 200, [M]: 150, [S]: 80 }, {})).toEqual([]);
	});

	it("a file with a ceiling fails when it grows past it, and asks to lower it when it shrinks", () => {
		expect(checkSizeRatchet({ [M]: 901 }, { [M]: 900 })[0]).toContain("ceiling 900");
		expect(checkSizeRatchet({ [M]: 900 }, { [M]: 900 })).toEqual([]);
		expect(checkSizeRatchet({ [M]: 700 }, { [M]: 900 })[0]).toContain("lower its ceiling");
	});

	it("a ceiling for a file that is gone fails, so the list cannot rot", () => {
		expect(checkSizeRatchet({}, { [M]: 900 })[0]).toContain("gone");
	});

	it("--update only lowers, and drops files that now fit", () => {
		expect(
			lowerCeilings({ [M]: 1000, [C]: 300, [S]: 60 }, { [M]: 900, [C]: 400, [S]: 90 })
		).toEqual({ [M]: 900, [C]: 300 });
	});

	it("tests, harnesses, declarations and generated files are not counted", () => {
		for (const p of [
			"packages/ui/src/lib/components/X/X.svelte.test.ts",
			"packages/ui/src/lib/components/X/XMatrix.test.svelte",
			"packages/ui/tests/x.slow.ts",
			"packages/ui/src/lib/env.d.ts",
			"packages/ui/src/lib/theme/public-tokens.ts",
		])
			expect(counted(p)).toBe(false);
		expect(counted(C)).toBe(true);
	});
});
