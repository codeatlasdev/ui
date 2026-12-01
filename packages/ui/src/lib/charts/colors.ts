// ─── Chart colour maths (#1129): pure, canvas-safe hex in and out ───────────────
import { contrastRatio, hexToOklch, oklchToHex } from "../utils/palette-generator.js";

const lum = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const hex = (l: number, c: number, h: number) =>
	oklchToHex(`oklch(${l.toFixed(4)} ${c.toFixed(4)} ${h.toFixed(2)})`);

/**
 * `color` moved in OKLCH lightness (hue kept) until it reads `min`:1 on `bg`: darker on a light card,
 * lighter on a dark one. A colour that already passes comes back unchanged. Both `#rrggbb`.
 */
export function withContrast(color: string, bg: string, min = 3): string {
	if ((contrastRatio(color, bg) ?? 0) >= min) return color;
	const { l, c, h } = hexToOklch(color);
	const step = lum(bg) > 0.18 ? -0.01 : 0.01;
	for (let L = l + step; L > 0.05 && L < 0.98; L += step) {
		// Chroma shrinks with lightness so the colour stays in the sRGB gamut instead of clipping off hue.
		const out = hex(L, Math.min(c, L * 0.4), h);
		if ((contrastRatio(out, bg) ?? 0) >= min) return out;
	}
	return step < 0 ? "#000000" : "#ffffff";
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
		if (o.fixed?.[key]) {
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

/** Black or white, whichever reads better as text on `bg` (`#rrggbb`): the label of a treemap tile. */
export function readableOn(bg: string): "#000000" | "#ffffff" {
	return (contrastRatio("#000000", bg) ?? 0) >= (contrastRatio("#ffffff", bg) ?? 0)
		? "#000000"
		: "#ffffff";
}
