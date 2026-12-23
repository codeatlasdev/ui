// ─── The hand-set colours of a preset, per scheme: labels for its solid fills, and no value left to the other scheme ───
import { hexToOklch, onFill } from "../utils/palette-generator.js";

const HEX = /^#[0-9a-f]{6}$/i;
/** Tones with a solid fill and a label of their own: `--ca-semantic-<tone>-fill` + `-contrast`. */
const SOLID_TONES = "error success warning info".split(" ");

/**
 * Solid fill and label for each tone of a hand-set map: an opaque `--ca-semantic-<tone>` colour (or an
 * explicit `-fill`) becomes that tone's fill, and `-contrast` is white or ink, whichever reads better
 * on it, like `--ca-brand-contrast` for the brand fill. A map that sets neither keeps the stylesheet's pair.
 */
export function withSemanticContrast<T extends Record<string, string>>(vars?: T): T {
	const out: Record<string, string> = { ...vars };
	for (const t of SOLID_TONES) {
		const k = `--ca-semantic-${t}`;
		const c = out[`${k}-fill`] ?? out[k] ?? "";
		const m = c.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/);
		const lch = m ? [+m[1], +m[2], +m[3]] : HEX.test(c) ? Object.values(hexToOklch(c)) : null;
		if (lch) {
			out[`${k}-fill`] = c;
			out[`${k}-contrast`] ??= onFill(lch[0], lch[1], lch[2]);
		}
	}
	// A solid `highlight` with no `highlightContrast` gets white or ink; any other keeps the page's text.
	const fill = out["--ca-highlight-bg"] ?? "";
	const m = fill.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/);
	const lch = m ? [+m[1], +m[2], +m[3]] : HEX.test(fill) ? Object.values(hexToOklch(fill)) : null;
	if (lch) out["--ca-highlight-fg"] ??= onFill(lch[0], lch[1], lch[2]);
	else if (fill) out["--ca-highlight-fg"] ??= "var(--ca-text-primary)";
	// A destructive row keeps its error text on the neutral fill; on a fill of the theme's own it takes that fill's text.
	if (out["--ca-highlight-fg"]) out["--ca-highlight-danger"] = out["--ca-highlight-fg"];
	return out as T;
}

/** The colour roles tokens.css declares in both schemes: they have a default to go back to. */
const STYLESHEET =
	/^--ca-(action-(hover|selected)|semantic-(success|warning|info|error)(-contrast)?|semantic-error-fill)$/;

/**
 * The token maps of a brand preset with every name in both (#2531). A colour set for one scheme alone would reach the
 * other through the cascade (a dark page is also `[data-preset]`) or by inheritance (an island): there it goes back to
 * the stylesheet, which is layered while a brand preset is not, or to unset when the stylesheet has no value.
 */
export function bothSchemes(own: Record<"light" | "dark", Record<string, string>>): typeof own {
	const light = { ...own.light };
	const dark = { ...own.dark };
	const reset = (name: string) => (STYLESHEET.test(name) ? "revert-layer" : "initial");
	for (const name of Object.keys(light)) dark[name] ??= reset(name);
	for (const name of Object.keys(own.dark)) light[name] ??= reset(name);
	return { light, dark };
}
