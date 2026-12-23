// ─── A design style, scoped to one element ─────────────────────────────────────────────────────────
// `themeCSS` writes a recipe on `:root` (and `[data-theme-scope]`). A style page needs the recipe on a
// subtree while the page around it keeps wearing the site's own theme, and a "before" subtree that
// wears the package default even though the site itself is a recipe (sketchbook).
//
// `designTokens` leaves a knob out when it equals the package default, so a recipe on its own would
// inherit whatever the page set. Every island therefore starts from `designDefaults()` and the recipe
// is layered on top: what you see is what an app with that `theme.ts` gets. Shadows and materials
// need no reset: the island carries `data-theme-scope` and `data-style`, so `tokens.css` and
// `materials.css` re-resolve them on the island itself. The one exception is the paper pattern, which
// this site overrides in `src/theme.ts` and the package default leaves empty.

import type { ThemeOptions } from "../../../packages/ui/src/lib/integrations/head/theme-script.ts";
// Relative imports of the package's pure theme modules (no Svelte): this file is also loaded by the
// unit tests, where the package root (which imports .svelte components) cannot be evaluated.
import {
	defineTheme,
	designDefaults,
	themeCSS,
} from "../../../packages/ui/src/lib/theme/define.ts";
import { type DesignStyleId, designStyle } from "../../../packages/ui/src/lib/theme/styles.ts";

/** Class that scopes the CSS of the "after" island. The "before" island uses `BEFORE`. */
export const AFTER = "sx-after";
export const BEFORE = "sx-before";

/**
 * Declarations of the package defaults on `selector`. The "before" island sits inside the page's own
 * recipe island, so it is scoped under the page island with an attribute (`.sx-after .sx-before[data-theme-scope]`, three
 * classes' worth of specificity beats the recipe's `.sx-after[data-theme-scope="dark"]`) and wins whatever the head order.
 */
const reset = (selector: string) =>
	`${selector}{${Object.entries({ ...designDefaults(), "--ca-page-mesh": "none" })
		.map(([k, v]) => `${k}:${v};`)
		.join("")}}`;

/**
 * Rewrite the `:root` / `[data-theme-scope]` selectors `themeCSS` emits to `.scope`, so the recipe
 * stays inside the island. Brand presets are keyed on `[data-preset]`, which works on any element.
 */
export function scopeCSS(css: string, scope: string): string {
	return css
		.replace(':root,\n[data-theme-scope="light"] {', `.${scope} {`)
		.replace(
			':root.dark,\n:root [data-theme-scope="dark"] {',
			`.${scope}[data-theme-scope="dark"],\n:root.dark .${scope}:not([data-theme-scope]) {`
		);
}

/**
 * `base.css` draws the glass mesh on `html[data-style="glass"]` through `body::before`, both outside an
 * island, so a glass island has nothing to blur. This is the same recipe (brand-tinted radial gradients,
 * stronger in dark), on the island itself: blur needs something colourful behind it to read.
 */
const MESH = {
	light: `radial-gradient(ellipse 80% 60% at 0% 0%, color-mix(in oklab, var(--ca-brand-main) 22%, transparent) 0%, transparent 60%), radial-gradient(ellipse 60% 50% at 100% 100%, oklch(0.68 0.14 235 / 0.18) 0%, transparent 55%), radial-gradient(ellipse 50% 40% at 50% 50%, oklch(0.60 0.13 150 / 0.12) 0%, transparent 50%)`,
	dark: `radial-gradient(ellipse 80% 60% at 0% 0%, color-mix(in oklab, var(--ca-brand-main) 42%, transparent) 0%, transparent 60%), radial-gradient(ellipse 60% 50% at 100% 100%, oklch(0.40 0.14 235 / 0.30) 0%, transparent 55%), radial-gradient(ellipse 50% 40% at 50% 50%, oklch(0.35 0.10 150 / 0.20) 0%, transparent 50%)`,
};

/** The mesh a glass or frosted island paints behind its content; empty for every other material. */
export const meshCSS = (scope: string) =>
	`.${scope}[data-style="glass"]{--ca-page-mesh:${MESH.light};}\n.${scope}[data-style="glass"][data-theme-scope="dark"]{--ca-page-mesh:${MESH.dark};}`;

/** CSS for the "before" island: the package default, with nothing of the page's own theme left. */
export const beforeCSS = () => reset(`.${AFTER} .${BEFORE}[data-theme-scope]`);

/** A recipe scoped to `.scope`: the package default, then the recipe on top. */
export function lookCSS(id: DesignStyleId, scope: string): string {
	return `${reset(`.${scope}`)}\n${scopeCSS(themeCSS(defineTheme(designStyle(id))), scope)}\n${meshCSS(scope)}`;
}

/** CSS for the "after" island. */
export const afterCSS = (id: DesignStyleId): string => lookCSS(id, AFTER);

/** The tokens a theme writes on the root, presets left out. */
const rootTokens = (theme: ThemeOptions) =>
	new Set(
		[...themeCSS(defineTheme(theme)).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
			.filter(([, on]) => on.includes(":root") && !on.includes("data-preset"))
			.flatMap(([, , body]) => [...body.matchAll(/(--ca-[\w-]+):/g)].map((m) => m[1]))
	);

/**
 * A recipe for a whole document that already carries the theme `page`, chosen at run time by `<html data-look="<id>">`.
 * `page` is on the root and again on every `[data-theme-scope]` in it (a `ThemeIsland`), so the look is written on both.
 * What `page` sets and the package has no default knob for (its shadows) goes back to the package's own stylesheet:
 * the theme is unlayered and the stylesheet is layered. The doubled attribute outweighs the page's `:root.dark` block.
 */
export const rootLookCSS = (id: DesignStyleId, page: ThemeOptions): string =>
	documentCSS(id, designStyle(id), page);

function documentCSS(id: string, theme: ThemeOptions, page: ThemeOptions): string {
	const root = `html[data-look="${id}"][data-look]`;
	const both = `${root}, ${root} [data-theme-scope]`;
	const back = [...rootTokens(page)].map((name) => `${name}:revert-layer;`).join("");
	const recipe = themeCSS(defineTheme(theme))
		.replace(':root,\n[data-theme-scope="light"] {', `${both} {`)
		.replace(
			':root.dark,\n:root [data-theme-scope="dark"] {',
			`${root}.dark,\n${root} [data-theme-scope="dark"] {`
		);
	return `${both}{${back}}\n${reset(both)}\n${recipe}`;
}

/**
 * The theme of a template that is a product of its own, for a whole document of this site. Its id is the name of its brand
 * preset. The brand is keyed on `data-look` too, not on `data-preset`: the visitor may have chosen a preset for this site,
 * and it must neither recolour the product nor be lost. `data-brand` is what the gallery viewer removes to try a preset.
 */
export function productCSS(theme: ThemeOptions, page: ThemeOptions): string {
	const id = productId(theme);
	return documentCSS(id, theme, page).replaceAll(
		`[data-preset="${id}"]`,
		`[data-look="${id}"][data-brand]`
	);
}

export function productId(theme: ThemeOptions): string {
	const id = theme.defaultPreset;
	if (!id || !theme.presets?.some((p) => p.id === id))
		throw new Error("A product theme names its own preset in defaultPreset");
	return id;
}
