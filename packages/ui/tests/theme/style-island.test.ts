import { describe, expect, it } from "bun:test";
import { STYLE_PAGE_IDS } from "../../../../site/src/data/styles/styles.ts";
import {
	AFTER,
	afterCSS,
	BEFORE,
	beforeCSS,
	rootLookCSS,
	scopeCSS,
} from "../../../../site/src/lib/style-island.ts";
import { defineTheme, designDefaults, themeCSS } from "../../src/lib/theme/define.ts";
import { designStyle } from "../../src/lib/theme/styles.ts";

// A style page shows a recipe on a subtree while the site around it wears its own theme (sketchbook),
// so the recipe must never leak to :root and the "before" side must hold the package defaults.
describe("style island CSS (#583)", () => {
	it("never writes a recipe on :root or html: the page around it keeps its theme", () => {
		for (const id of STYLE_PAGE_IDS) {
			const css = afterCSS(id);
			// A rule on the root itself; `:root.dark .sx-after` (the island following the page toggle) is a descendant.
			expect(css).not.toMatch(/(^|\n):root(\.dark)?\s*[,{]/);
			expect(css).not.toMatch(/(^|\n)html[\s,{.[]/);
			expect(css).not.toContain('[data-theme-scope="light"] {');
		}
	});

	it("starts from the package defaults, then the recipe, so nothing of the page leaks in", () => {
		const css = afterCSS("brutalism");
		const defaults = css.indexOf(`.${AFTER}{`);
		const recipe = css.indexOf(`.${AFTER} {`);
		expect(defaults).toBeGreaterThanOrEqual(0);
		expect(recipe).toBeGreaterThan(defaults);
		// Every default knob is reset, and the recipe's own value comes after it.
		for (const name of Object.keys(designDefaults())) expect(css).toContain(`${name}:`);
		expect(css.slice(recipe)).toContain("--ca-border-width: 3px;");
	});

	it("keeps the dark block of a recipe inside the island", () => {
		const css = afterCSS("glassmorphism");
		// Dark when the island asks for it, or when the page is dark and the island has no scope of its own.
		expect(css).toContain(
			`.${AFTER}[data-theme-scope="dark"],\n:root.dark .${AFTER}:not([data-theme-scope]) {`
		);
		expect(css).toContain("--ca-glass-rim: oklch(1 0 0 / 0.32);");
	});

	it("the before side is the package default and beats the recipe wrapped around it", () => {
		const css = beforeCSS();
		expect(css.startsWith(`.${AFTER} .${BEFORE}[data-theme-scope]{`)).toBe(true);
		for (const [name, value] of Object.entries(designDefaults()))
			expect(css).toContain(`${name}:${value};`);
		expect(css).toContain("--ca-page-mesh:none;");
	});

	it("scopeCSS rewrites exactly the two selectors themeCSS emits for the root", () => {
		const css = themeCSS(defineTheme(designStyle("glassmorphism")));
		const scoped = scopeCSS(css, "x");
		expect(scoped).not.toMatch(/(^|\n):root(\.dark)?\s*[,{]/);
		expect(scoped).toContain(".x {");
		expect(scoped).toContain(
			'.x[data-theme-scope="dark"],\n:root.dark .x:not([data-theme-scope]) {'
		);
	});
});

// The demo app of the home page is a document of the site, so it carries the site's theme on its root and again on the
// app's `ThemeIsland` (`[data-theme-scope]`): every look showed the site's serif and hard shadows (#2311).
describe("a look for a whole document (#2311)", () => {
	const page = designStyle("sketchbook");
	const blocks = (css: string) =>
		[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, on, body]) => ({
			on: on.trim(),
			names: [...body.matchAll(/(--ca-[\w-]+):/g)].map((m) => m[1]),
		}));

	for (const id of ["default", "swiss", "terminal"] as const)
		it(`${id}: takes back every token of the page's theme, on the root and on the island in it`, () => {
			const look = blocks(rootLookCSS(id, page));
			const root = `html[data-look="${id}"][data-look]`;
			for (const target of [root, `${root} [data-theme-scope]`]) {
				const set = new Set(
					look.filter((b) => b.on.split(/,\s*/).includes(target)).flatMap((b) => b.names)
				);
				const left = blocks(themeCSS(defineTheme(page)))
					.flatMap((b) => b.names)
					.filter((n) => !set.has(n));
				expect(left, target).toEqual([]);
			}
		});

	it("keeps the recipe's dark block for the root and for a dark island", () => {
		const css = rootLookCSS("glassmorphism", page);
		const root = 'html[data-look="glassmorphism"][data-look]';
		expect(css).toContain(`${root}.dark,\n${root} [data-theme-scope="dark"] {`);
	});
});
