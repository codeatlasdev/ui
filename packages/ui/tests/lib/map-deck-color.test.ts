import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deckColor } from "../../src/lib/map/color";

const ROOT = join(import.meta.dir, "../../../..");

// #2206: the docs gave deck.gl the 0-1 alpha of the tokens. It reads 0-255, so every layer copied from them was invisible.
describe("theme colours for deck.gl", () => {
	it("scales alpha to 0-255 and leaves the colour as it is", () => {
		expect(deckColor([150, 191, 255, 1])).toEqual([150, 191, 255, 255]);
		expect(deckColor([150, 191, 255, 0.35])).toEqual([150, 191, 255, 89]);
		expect(deckColor([0, 0, 0, 0])).toEqual([0, 0, 0, 0]);
	});

	for (const file of [
		"site/src/content/docs/map/index.mdx",
		"site/src/content/docs/getting-started/map-page-recipe.mdx",
		"site/src/demos/map/stage/ThemedMap.svelte",
	])
		it(`${file} converts every layer colour`, () => {
			const src = readFileSync(join(ROOT, file), "utf8");
			const colours = src.match(/get(?:Fill|Line)?Color: (?!mapState)[^\n]+/g) ?? [];
			expect(colours.length).toBeGreaterThan(0);
			expect(colours.filter((c) => !c.includes("deckColor("))).toEqual([]);
		});
});
