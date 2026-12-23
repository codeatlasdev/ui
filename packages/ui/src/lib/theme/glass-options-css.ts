// `ThemeOptions.glass`: its validation and the CSS it emits.

import { cssBlock } from "../utils/palette-generator.js";
import type { GlassOptions } from "./define.js";

/** A plain length (`14px`, `0.875rem`): it lands inside `max(16px, …)`, so no function or declaration syntax. */
export const CSS_LENGTH = /^\d*\.?\d+(px|rem|em)$/;

/** A percentage with no function or declaration syntax: `180%`, `150.5%`. */
const CSS_PERCENT = /^\d*\.?\d+%$/;
const GLASS_EDGES: readonly NonNullable<GlassOptions["edge"]>[] = ["specular", "outline", "none"];

/** Reject a `glass` option that could leave its declaration or is outside its range. */
export function checkGlass(g: GlassOptions): void {
	const bad = (key: string, want: string, got: unknown) => {
		throw new Error(`[codeatlasdev/ui] glass.${key} must be ${want}, got ${JSON.stringify(got)}`);
	};
	if (g.blur !== undefined && !CSS_LENGTH.test(g.blur)) bad("blur", 'a length like "24px"', g.blur);
	if (g.saturate !== undefined && !CSS_PERCENT.test(g.saturate))
		bad("saturate", 'a percentage like "180%"', g.saturate);
	for (const k of ["fill", "overlayFill"] as const) {
		const v = g[k];
		if (v !== undefined && !(typeof v === "number" && v >= 0 && v <= 1))
			bad(k, "a number from 0 to 1", v);
	}
	if (g.edge !== undefined && !GLASS_EDGES.includes(g.edge))
		bad("edge", GLASS_EDGES.map((e) => `"${e}"`).join(", "), g.edge);
}

/** Alpha as the percentage `color-mix` takes: `0.94` → `94`. */
const pct = (alpha: number) => +(alpha * 100).toFixed(2);

const GLASS_EDGE_VALUE: Record<NonNullable<GlassOptions["edge"]>, string> = {
	specular: "inset 0 1px 0 var(--ca-glass-rim)",
	outline: "inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle)",
	none: "0 0 #0000",
};

/**
 * Selectors the glass values apply on: the `glass` style, and the scheme/preset islands inside it (they re-resolve
 * the surface tokens the fills mix with). Never the opaque styles: unlayered, the block would out-rank their `none`.
 */
const GLASS_SELECTOR =
	'[data-style="glass"],\n[data-style="glass"] :is([data-theme-scope], [data-ca-tokens]):not([data-style])';

/** `glass` option → one block of custom properties, only for the parts that were set. */
export function glassCSS(g: GlassOptions): string {
	const root: Record<string, string> = {};
	if (g.blur !== undefined || g.saturate !== undefined)
		root["--ca-blur-regular"] = `blur(${g.blur ?? "22px"}) saturate(${g.saturate ?? "180%"})`;
	if (g.fill !== undefined)
		root["--ca-glass-tint"] =
			`color-mix(in oklab, var(--ca-surface-raised) ${pct(g.fill)}%, transparent)`;
	if (g.overlayFill !== undefined)
		root["--ca-overlay-bg"] =
			`color-mix(in oklab, var(--ca-surface-floating, var(--ca-surface-overlay)) ${pct(g.overlayFill)}%, transparent)`;
	if (g.edge !== undefined) {
		root["--ca-surface-glass-edge"] = GLASS_EDGE_VALUE[g.edge];
		root["--ca-mat-edge"] = "var(--ca-surface-glass-edge)";
	}
	return Object.keys(root).length ? cssBlock(GLASS_SELECTOR, root) : "";
}

/** Stylesheet defaults of the knobs below (tokens.css): a theme that keeps them emits no CSS for them. */
