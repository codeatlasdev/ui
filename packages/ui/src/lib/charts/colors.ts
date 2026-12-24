// ─── Chart colour maths (#1129): pure, canvas-safe hex in and out ───────────────
import { hexToRgb, relativeLuminance, WCAG } from "../utils/color-space.js";
import { contrastRatio, hexToOklch, oklchToHex } from "../utils/palette-generator.js";

const hex = (l: number, c: number, h: number) =>
	oklchToHex(`oklch(${l.toFixed(4)} ${c.toFixed(4)} ${h.toFixed(2)})`);

/**
 * `color` moved in OKLCH lightness (hue kept) until it reads `min`:1 on `bg`: darker on a light card,
 * lighter on a dark one. A colour that already passes comes back unchanged. Both `#rrggbb`.
 */
export function withContrast(color: string, bg: string, min = WCAG.AA_LARGE): string {
	if ((contrastRatio(color, bg) ?? 0) >= min) return color;
	const { l, c, h } = hexToOklch(color);
	const step = relativeLuminance(hexToRgb(bg)) > 0.18 ? -0.01 : 0.01;
	for (let L = l + step; L > 0.05 && L < 0.98; L += step) {
		// Chroma shrinks with lightness so the colour stays in the sRGB gamut instead of clipping off hue.
		const out = hex(L, Math.min(c, L * 0.4), h);
		if ((contrastRatio(out, bg) ?? 0) >= min) return out;
	}
	return step < 0 ? "#000000" : "#ffffff";
}

// A calm ramp after the brand, as `[hue turn, lightness, chroma]`: the brand's hue and its opposite, told apart by
// lightness, which a colour deficiency keeps. The first six come from a search; chart-colors.test.ts holds the gaps.
const CALM_RAMP = {
	light: [
		[177, 0.37, 0.11],
		[160, 0.64, 0.115],
		[-21, 0.33, 0.11],
		[160, 0.52, 0.115],
		[2, 0.45, 0.115],
		[0, 0.6, 0.02],
		[180, 0.45, 0.03],
	],
	dark: [
		[-11, 0.87, 0.115],
		[160, 0.68, 0.105],
		[191, 0.56, 0.115],
		[160, 0.92, 0.065],
		[187, 0.79, 0.115],
		[180, 0.72, 0.03],
		[0, 0.74, 0.08],
	],
} as const;

/** Eight series colours from one brand colour, the brand first, each at 3:1 or more on `card`. All `#rrggbb`. */
export function calmRamp(brand: string, card: string): string[] {
	const { h } = hexToOklch(brand);
	const slots = CALM_RAMP[hexToOklch(card).l < 0.5 ? "dark" : "light"];
	return [brand, ...slots.map(([turn, L, c]) => hex(L, c, (h + turn + 360) % 360))].map((c) =>
		withContrast(c, card)
	);
}

/** Keys that mean "everything else": they all get the one gray (case and spacing ignored). */
export const OTHER_KEYS: readonly string[] = [
	"other",
	"others",
	"outro",
	"outros",
	"otros",
	"rest",
];

function fnv(s: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
	return h >>> 0;
}

export interface AssignOptions {
	/** Series colours, hex. */
	palette: readonly string[];
	/** The one gray for "Other". */
	other: string;
	/** Keys pinned to a colour; the rest avoid those colours. */
	fixed?: Readonly<Record<string, string>>;
	/** Keys that mean "everything else". Default: other, others, outros… (case-insensitive). */
	otherKeys?: readonly string[];
}

/**
 * A colour per category that does not depend on which other categories the chart has: each key hashes
 * to its own slot, so "Pix" is the same colour in every chart. A clash in one chart moves the later key
 * (by sorted order, so the result does not depend on the order of `keys`) to the next free slot; pin a
 * key with `fixed` when it must never move. "Other" keys share the `other` gray and nobody else gets it.
 */
export function assignColors(keys: readonly string[], o: AssignOptions): Record<string, string> {
	const out: Record<string, string> = {};
	const isOther = new Set((o.otherKeys ?? OTHER_KEYS).map((k) => k.trim().toLowerCase()));
	const palette = o.palette.filter((c) => c.toLowerCase() !== o.other.toLowerCase());
	const taken = new Set<string>();
	for (const [k, c] of Object.entries(o.fixed ?? {}))
		if (keys.includes(k)) taken.add(c.toLowerCase());
	for (const key of [...keys].sort()) {
		if (o.fixed && Object.hasOwn(o.fixed, key) && o.fixed[key]) {
			out[key] = o.fixed[key];
			continue;
		}
		if (isOther.has(key.trim().toLowerCase())) {
			out[key] = o.other;
			continue;
		}
		const start = fnv(key) % palette.length;
		let pick = palette[start];
		for (let i = 0; i < palette.length; i++) {
			const c = palette[(start + i) % palette.length];
			if (!taken.has(c.toLowerCase())) {
				pick = c;
				break;
			}
		}
		taken.add(pick.toLowerCase());
		out[key] = pick;
	}
	return out;
}

/** Lightness range of a scale: light steps on a light card, the reverse on a dark one. */
const RANGE = { light: [0.93, 0.42], dark: [0.3, 0.82] } as const;
/** Hues of the diverging ends: blue against orange tells apart under red-green colour blindness. */
const DIVERGE = [250, 55] as const;

/**
 * Hex steps for a sequential scale (one hue, low → high value) or a diverging one (two hues around a
 * neutral middle). Adjacent steps differ by at least 0.06 in OKLCH lightness up to 9 steps.
 */
export function scaleColors(
	kind: "sequential" | "diverging",
	steps: number,
	{ hue, dark = false }: { hue: number; dark?: boolean }
): string[] {
	const [from, to] = dark ? RANGE.dark : RANGE.light;
	if (kind === "sequential")
		return Array.from({ length: steps }, (_, i) => {
			const t = steps === 1 ? 1 : i / (steps - 1);
			const L = from + (to - from) * t;
			return hex(L, 0.03 + 0.12 * t, hue);
		});
	const half = Math.floor(steps / 2);
	const side = (h: number) =>
		Array.from({ length: half }, (_, i) => {
			const t = (half - i) / half;
			return hex(from + (to - from) * t, 0.04 + 0.11 * t, h);
		});
	const middle = steps % 2 ? [hex(from, 0, 0)] : [];
	return [...side(DIVERGE[0]), ...middle, ...side(DIVERGE[1]).reverse()];
}
