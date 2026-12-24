// Text from a model, a page or a paste that made one of these take minutes: each answers in time that grows with it.
import { describe, expect, it } from "bun:test";
import { groupFindings } from "../../src/cli/audit/group.ts";
import type { AuditFinding } from "../../src/cli/audit/types.ts";
import { parsePartial } from "../../src/lib/chat/json.ts";
import { mask } from "../../src/lib/chat/screen.ts";
import { citeSources } from "../../src/lib/chat/sources.ts";
import { withoutTypos } from "../../src/lib/components/Docs/search-typo.ts";

const ms = (run: () => unknown) => {
	const from = performance.now();
	run();
	return performance.now() - from;
};
const CASES: [string, () => unknown][] = [
	["half-written tool arguments", () => parsePartial(`{"q":${" ".repeat(3000)}!`)],
	["citation markers", () => citeSources("[1](".repeat(20_000), [])],
	["the screen summary's mask", () => mask("a".repeat(100_000))],
	[
		"the audit's grouping",
		() =>
			groupFindings([
				{
					rule: "r",
					severity: "error",
					measured: "a".repeat(100_000),
					viewport: { width: 390, height: 844 },
					scheme: "light",
				} as unknown as AuditFinding,
			]),
	],
	["a pasted word in the docs search", () => withoutTypos(["a".repeat(5000)], () => [" docs"])],
];
describe("work bounded by the length of the text", () => {
	for (const [name, run] of CASES)
		it(name, () => {
			expect(ms(run)).toBeLessThan(500);
		});
});

describe("parsePartial, with the tail cut in one pass", () => {
	for (const [source, value] of [
		['{"a":1,"b":', { a: 1 }],
		['{"a":1,"b"', { a: 1 }],
		['{"a":1,"b":tr', { a: 1 }],
		['{"a":"x\\"y","b', { a: 'x"y' }],
		['{"a":[1,2,', { a: [1, 2] }],
		['{"a":{"b":"c"  ,  ', { a: { b: "c" } }],
		['{"a":-1.5e', {}],
	] as const)
		it(source, () => {
			expect(parsePartial(source)).toEqual(value);
		});
});
