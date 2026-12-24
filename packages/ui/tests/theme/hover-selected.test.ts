import { expect, it } from "bun:test";
import { join } from "node:path";
import { hoverOverSelected } from "../_helpers/hover-selected.ts";

const LIB = join(import.meta.dir, "../../src/lib");

it("finds a hover that repaints what is selected, and accepts one that leaves it alone", () => {
	const active = ".ca-tab[data-state='active'] { background: white; }";
	expect(
		hoverOverSelected(`.ca-tab:hover:not([disabled]) { background: gray; } ${active}`)
	).toEqual([".ca-tab:hover:not([disabled]) paints background over .ca-tab[data-state='active']"]);
	expect(
		hoverOverSelected(
			`.ca-tab:hover:not([disabled], [data-state='active']) { background: gray; } ${active}`
		)
	).toEqual([]);
	expect(hoverOverSelected(`.ca-tab:hover { background: gray; } ${active}`)).toEqual([]);
});

// A finger leaves `:hover` on what it tapped: a hover that beats the selected look makes the choice look undone.
it("no component's hover paints over its selected state", async () => {
	const found: string[] = [];
	for (const file of new Bun.Glob("**/*.{css,svelte}").scanSync(LIB)) {
		if (file.includes(".test.")) continue;
		const text = await Bun.file(join(LIB, file)).text();
		const css = file.endsWith(".svelte")
			? (text.match(/<style[^>]*>([\s\S]*)<\/style>/)?.[1] ?? "")
			: text;
		for (const line of hoverOverSelected(css)) found.push(`${file}: ${line}`);
	}
	expect(found).toEqual([]);
});
