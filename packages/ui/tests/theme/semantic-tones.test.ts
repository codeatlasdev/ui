import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ERROR_FILL, SEMANTIC_TONES } from "../../src/lib/theme/semantic-tones.ts";

// #1706: tokens.css is what the browser reads, semantic-tones.ts what the build measures with. They are one value.
const css = readFileSync(join(import.meta.dir, "../../src/lib/styles/tokens.css"), "utf8");
/** Every `name: oklch(l c h)` declaration, in file order. */
const declared = (name: string) =>
	[...css.matchAll(new RegExp(`${name}:\\s*oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`, "g"))].map(
		(m) => ({ l: Number(m[1]), c: Number(m[2]), h: Number(m[3]) })
	);

describe("semantic tones (#1706)", () => {
	for (const name of Object.keys(SEMANTIC_TONES.light) as (keyof typeof SEMANTIC_TONES.light)[])
		it(`${name}: light then dark, as tokens.css declares them`, () => {
			expect(declared(name)).toEqual([SEMANTIC_TONES.light[name], SEMANTIC_TONES.dark[name]]);
		});

	it("--ca-semantic-error-fill is the same in both schemes", () => {
		expect(declared("--ca-semantic-error-fill")).toEqual([ERROR_FILL, ERROR_FILL]);
	});
});
