// Text from a model, a page or a paste that made one of these take minutes: each answers in time that grows with it.
import { describe, expect, it } from "bun:test";
import { groupFindings } from "../../src/cli/audit/group.ts";
import type { AuditFinding } from "../../src/cli/audit/types.ts";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { importsComponent, importsIn } from "../../src/cli/doctor-astro.ts";
import { parsePartial } from "../../src/lib/chat/json.ts";
import { mask } from "../../src/lib/chat/screen.ts";
import { citeSources } from "../../src/lib/chat/sources.ts";
import { withoutTypos } from "../../src/lib/components/Docs/search-typo.ts";

const catalog = buildCatalog({
	manifest: { components: [], exports: [] },
	parts: { components: [] },
	packageExports: ["."],
});
/** `R$`, spaces, then a statement that uses `toFixed`, on one line. */
const spaced = `<script>const a = "R$${" ".repeat(400)}"; const b = (1).toFixed(2);</script>`;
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
	["a line of spaces in check", () => checkSource("A.svelte", spaced, catalog)],
	["a page of names in doctor", () => importsComponent(`import ${"A ".repeat(20_000)}`)],
	[
		"a long line of toFixed in check",
		() =>
			checkSource(
				"A.svelte",
				`<script>const a = [${"(1).toFixed(2),".repeat(6000)}];</script>`,
				catalog
			),
	],
	["an import followed by spaces in doctor", () => importsIn(`import${" ".repeat(60_000)}`)],
	["a pasted word in the docs search", () => withoutTypos(["a".repeat(5000)], () => [" docs"])],
];
describe("work bounded by the length of the text", () => {
	for (const [name, run] of CASES)
		it(name, () => {
			expect(ms(run)).toBeLessThan(500);
		});
});

describe("doctor finds a component import", () => {
	for (const [source, found] of [
		['import { Button } from "@codeatlasdev/ui";', true],
		["import {\n	Button,\n	importFoo as Foo\n} from '@codeatlasdev/ui/x'", true],
		['import type { Props } from "@codeatlasdev/ui";', false],
		['import { toast } from "@codeatlasdev/ui";', false],
		['import A from "a"; import { toast } from "@codeatlasdev/ui";', false],
		['import { toast } from "@codeatlasdev/ui"; import { Card } from "@codeatlasdev/ui";', true],
	] as const)
		it(source, () => {
			expect(importsComponent(source)).toBe(found);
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
