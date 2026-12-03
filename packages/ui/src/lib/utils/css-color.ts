// ─── CSS color → sRGB + alpha, at build time ─────────────────────────────────
// Theme tooling needs two answers about a role color a theme author wrote: "is this one CSS color
// and nothing else" (it lands inside a declaration, so `;`/`{}` must never get through) and "what
// pixels is it" (contrast after compositing alpha). No DOM, no canvas: it runs in Vite and Astro.
// Colors the parser cannot evaluate (`var()`, named keywords, relative color syntax) are valid but
// `parseCssColor` returns null for them (`color-mix()` too, unless the caller passes the evaluator from `css-color-mix.ts`), so a contrast check skips them instead of guessing.

/** Encoded sRGB 0..1 and alpha 0..1, the space and order browsers blend in. */
export interface ParsedColor {
	rgb: [number, number, number];
	alpha: number;
}

const NUM = "[+-]?(?:\\d+\\.?\\d*|\\.\\d+)";
const ALPHA = `(?:\\s*/\\s*(${NUM})(%)?)?`;
export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function alphaOf(value: string | undefined, percent: string | undefined): number {
	if (value === undefined) return 1;
	return clamp01(percent ? Number.parseFloat(value) / 100 : Number.parseFloat(value));
}

/** WCAG 2 contrast floors: AAA text, AA text, AA large text and UI parts (1.4.3, 1.4.6, 1.4.11). */
export const WCAG = { AAA: 7, AA: 4.5, AA_LARGE: 3 } as const;

type Rgb = ParsedColor["rgb"];

/** sRGB transfer, encoded 0..1 → linear light. */
export const srgbDecode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** sRGB transfer, linear light → encoded 0..1 (clamped to the gamut). */
export const srgbEncode = (lin: number) => {
	const x = clamp01(lin);
	return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
};

/** WCAG relative luminance of an encoded sRGB color. */
export const relativeLuminance = ([r, g, b]: Rgb) =>
	0.2126 * srgbDecode(r) + 0.7152 * srgbDecode(g) + 0.0722 * srgbDecode(b);

/** WCAG contrast ratio (1 to 21) between two opaque encoded sRGB colors. */
export function wcagRatio(a: Rgb, b: Rgb): number {
	const [x, y] = [relativeLuminance(a), relativeLuminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `#rrggbb` as encoded sRGB 0..1 (no validation: callers pass a checked hex). */
export const hexToRgb = (hex: string): Rgb =>
	[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

/** One 0..1 channel (or alpha) as two hex digits, clamped. */
export const hexByte = (v: number) =>
	Math.round(clamp01(v) * 255)
		.toString(16)
		.padStart(2, "0");

/** Encoded sRGB 0..1 as `#rrggbb`. */
export const rgbToHex = (rgb: readonly number[]) => `#${rgb.map(hexByte).join("")}`;

/** OKLab → linear sRGB, not clamped: a channel outside 0..1 is outside the sRGB gamut. */
export function oklabToLinearRgb(L: number, a: number, b: number): Rgb {
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
}

/** OKLab → encoded sRGB (gamut-clipped by clamping, like the rest of the package). */
export function oklabToRgb(L: number, a: number, b: number): Rgb {
	const [r, g, bl] = oklabToLinearRgb(L, a, b);
	return [srgbEncode(r), srgbEncode(g), srgbEncode(bl)];
}

/** OKLCH (hue in degrees) → linear sRGB, not clamped. */
export function oklchToLinearRgb(L: number, C: number, H: number): Rgb {
	const h = (H * Math.PI) / 180;
	return oklabToLinearRgb(L, C * Math.cos(h), C * Math.sin(h));
}

/** OKLCH (hue in degrees) → encoded sRGB (gamut-clipped). */
export function oklchToRgb(L: number, C: number, H: number): Rgb {
	const h = (H * Math.PI) / 180;
	return oklabToRgb(L, C * Math.cos(h), C * Math.sin(h));
}

/** Encoded sRGB → OKLab (Björn Ottosson's matrices). */
export function rgbToOklab([r, g, b]: Rgb): [number, number, number] {
	const [R, G, B] = [srgbDecode(r), srgbDecode(g), srgbDecode(b)];
	const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
	const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
	const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
}

/** Encoded sRGB → OKLCH, unrounded; hue is 0 for achromatic colors. */
export function rgbToOklch(rgb: Rgb): { l: number; c: number; h: number } {
	const [l, a, b] = rgbToOklab(rgb);
	const c = Math.hypot(a, b);
	const h = c < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
	return { l, c, h };
}

function hexColor(t: string): ParsedColor | null {
	const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(t);
	if (!m) return null;
	let h = m[1];
	if (h.length <= 4) h = [...h].map((c) => c + c).join("");
	const byte = (i: number) => Number.parseInt(h.slice(i, i + 2), 16) / 255;
	return { rgb: [byte(0), byte(2), byte(4)], alpha: h.length === 8 ? byte(6) : 1 };
}

function rgbColor(t: string): ParsedColor | null {
	const sep = "(?:\\s*,\\s*|\\s+)";
	const m = new RegExp(
		`^rgba?\\(\\s*(${NUM})(%)?${sep}(${NUM})(%)?${sep}(${NUM})(%)?(?:\\s*[,/]\\s*(${NUM})(%)?)?\\s*\\)$`,
		"i"
	).exec(t);
	if (!m) return null;
	const ch = (v: string, pct?: string) =>
		clamp01(pct ? Number.parseFloat(v) / 100 : Number.parseFloat(v) / 255);
	return {
		rgb: [ch(m[1], m[2]), ch(m[3], m[4]), ch(m[5], m[6])],
		alpha: alphaOf(m[7], m[8]),
	};
}

function oklchColor(t: string): ParsedColor | null {
	const m = new RegExp(
		`^oklch\\(\\s*(${NUM})(%)?\\s+(${NUM})\\s+(${NUM})(?:deg)?${ALPHA}\\s*\\)$`,
		"i"
	).exec(t);
	if (!m) return null;
	const L = m[2] ? Number.parseFloat(m[1]) / 100 : Number.parseFloat(m[1]);
	const C = Number.parseFloat(m[3]);
	return {
		rgb: oklchToRgb(L, C, Number.parseFloat(m[4])),
		alpha: alphaOf(m[5], m[6]),
	};
}

/** Split on top-level commas (not inside a nested function). */
export function splitTop(s: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let cur = "";
	for (const ch of s) {
		if (ch === "(") depth++;
		if (ch === ")") depth--;
		if (ch === "," && depth === 0) {
			out.push(cur.trim());
			cur = "";
		} else cur += ch;
	}
	out.push(cur.trim());
	return out;
}

const KEYWORDS: Record<string, ParsedColor> = {
	transparent: { rgb: [0, 0, 0], alpha: 0 },
	white: { rgb: [1, 1, 1], alpha: 1 },
	black: { rgb: [0, 0, 0], alpha: 1 },
};

/**
 * Evaluate a CSS color to encoded sRGB + alpha: `#rgb[a]`, `#rrggbb[aa]`, `rgb()/rgba()`, `oklch()`
 * (all with `/ alpha`), `color-mix(in oklab|srgb, …)` of those, and `transparent`/`white`/`black`.
 * Null for anything else: `var()`, other keywords, relative colors, and any string that carries a
 * declaration separator.
 */
export function parseCssColor(
	color: string,
	extra?: (t: string) => ParsedColor | null
): ParsedColor | null {
	const t = color.trim();
	if (!t || /[;{}]/.test(t)) return null;
	return (
		KEYWORDS[t.toLowerCase()] ?? hexColor(t) ?? rgbColor(t) ?? oklchColor(t) ?? extra?.(t) ?? null
	);
}

/**
 * Whether `value` is safe and meaningful as one role color inside a declaration: no declaration
 * separators or braces, balanced parentheses, and either something `parseCssColor` evaluates or a
 * `var()`/`color-mix()`/`light-dark()`/other color function the browser will resolve.
 */
export function isCssColor(value: string): boolean {
	const t = value.trim();
	if (!t || /[;{}\\]|\/\*|\*\//.test(t)) return false;
	let depth = 0;
	for (const ch of t) {
		if (ch === "(") depth++;
		if (ch === ")" && --depth < 0) return false;
	}
	if (depth !== 0) return false;
	if (parseCssColor(t)) return true;
	return /^(?:var|color-mix|color|light-dark|hsl|hsla|hwb|lab|lch|oklab|oklch|rgb|rgba)\(/i.test(t);
}

/**
 * `#000000` or `#ffffff`, whichever has the higher WCAG contrast on `color` (alpha ignored). Black
 * when the color cannot be evaluated.
 */
export function readableOn(color: string): "#000000" | "#ffffff" {
	const p = parseCssColor(color);
	if (!p) return "#000000";
	return wcagRatio([0, 0, 0], p.rgb) >= wcagRatio([1, 1, 1], p.rgb) ? "#000000" : "#ffffff";
}
