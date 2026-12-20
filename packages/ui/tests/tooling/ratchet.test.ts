import { describe, expect, it } from "bun:test";
import {
	countByFile,
	DUPES,
	counted as dupeCounted,
} from "../../../../scripts/lint/dupe-ratchet.ts";
import { LITERALS, counted as literalCounted } from "../../../../scripts/lint/literal-ratchet.ts";
import { checkCeilings, lowerCeilings } from "../../../../scripts/lint/ratchet.ts";
import { counted, SIZE } from "../../../../scripts/lint/size-ratchet.ts";

// #1690: a new file is held to the limit, an old one over it may only shrink.
const C = "packages/ui/src/lib/components/X/X.svelte";
const M = "packages/ui/src/lib/utils/x.ts";
const S = "packages/ui/src/lib/stores/x.svelte.ts";

describe("size ratchet (#1690)", () => {
	it("a new file over its limit fails, at the limit passes (component 200, module 150, store 80)", () => {
		expect(checkCeilings({ [C]: 201, [M]: 151, [S]: 81 }, {}, SIZE)).toHaveLength(3);
		expect(checkCeilings({ [C]: 200, [M]: 150, [S]: 80 }, {}, SIZE)).toEqual([]);
	});

	it("a file with a ceiling fails when it grows past it, and asks to lower it when it shrinks", () => {
		expect(checkCeilings({ [M]: 901 }, { [M]: 900 }, SIZE)[0]).toContain("ceiling 900");
		expect(checkCeilings({ [M]: 900 }, { [M]: 900 }, SIZE)).toEqual([]);
		expect(checkCeilings({ [M]: 700 }, { [M]: 900 }, SIZE)[0]).toContain("to lower it");
	});

	it("a ceiling for a file that is gone fails, so the list cannot rot", () => {
		expect(checkCeilings({}, { [M]: 900 }, SIZE)[0]).toContain("gone");
	});

	it("--update only lowers, and drops files that now fit", () => {
		const now = { [M]: 1000, [C]: 300, [S]: 60 };
		expect(lowerCeilings(now, { [M]: 900, [C]: 400, [S]: 90 }, SIZE.limitOf)).toEqual({
			[M]: 900,
			[C]: 300,
		});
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

describe("literal ratchet (#1690)", () => {
	it("a new file may hold no written-out value; one with a ceiling only goes down", () => {
		expect(checkCeilings({ [C]: 1 }, {}, LITERALS)[0]).toContain("at most 0");
		expect(checkCeilings({ [C]: 3 }, { [C]: 3 }, LITERALS)).toEqual([]);
		expect(lowerCeilings({ [C]: 0 }, { [C]: 3 }, LITERALS.limitOf)).toEqual({});
	});

	it("generated stylesheets and test harnesses are not counted", () => {
		for (const p of [
			"packages/ui/src/lib/styles/breakpoints.css",
			"packages/ui/src/lib/styles/layout.css",
			"packages/ui/src/lib/styles/presets/ocean.css",
			"packages/ui/src/lib/components/X/XMatrix.test.svelte",
		])
			expect(literalCounted(p)).toBe(false);
		expect(literalCounted("site/src/templates/app/Billing.svelte")).toBe(true);
	});
});

describe("dupe ratchet (#1727)", () => {
	it("a clone counts once per side, twice in a file that copies itself", () => {
		const clone = (a: string, b: string) =>
			({ duplicationA: { sourceId: a }, duplicationB: { sourceId: b } }) as never;
		expect(countByFile([clone("a.ts", "b.ts"), clone("a.ts", "a.ts")])).toEqual({
			"a.ts": 3,
			"b.ts": 1,
		});
	});

	it("the docs demos are copies by design and are not counted; the site's own code is", () => {
		expect(dupeCounted("site/src/demos/inputs/slider/Single.svelte")).toBe(false);
		expect(dupeCounted("site/src/demos-changelog/5.0.0/CheckRun.svelte")).toBe(false);
		expect(dupeCounted("site/src/templates/app/Billing.svelte")).toBe(true);
		expect(checkCeilings({ "x.ts": 1 }, {}, DUPES)[0]).toContain("at most 0");
	});
});
