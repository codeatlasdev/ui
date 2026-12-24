// ─── CSS color → sRGB + alpha, at build time ─────────────────────────────────
// Theme tooling needs two answers about a role color a theme author wrote: "is this one CSS color
// and nothing else" (it lands inside a declaration, so `;`/`{}` must never get through) and "what
// pixels is it" (contrast after compositing alpha). No DOM, no canvas: it runs in Vite and Astro.
// Colors the parser cannot evaluate (`var()`, named keywords, relative color syntax) are valid but
// `parseCssColor` returns null for them (`color-mix()` too, unless the caller passes the evaluator from `css-color-mix.ts`), so a contrast check skips them instead of guessing.

import { oklchToRgb, type Rgb, wcagRatio } from "./color-space.js";
import { clamp01 } from "./math.js";

/** Encoded sRGB 0..1 and alpha 0..1, the space and order browsers blend in. */
export interface ParsedColor {
	rgb: Rgb;
	alpha: number;
}

// The digits after the dot need the dot: `\d+\.?\d*` splits a run of digits in every possible way.
const NUM = "[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)";
const ALPHA = `(?:\\s*/\\s*(${NUM})(%)?)?`;

function alphaOf(value: string | undefined, percent: string | undefined): number {
	if (value === undefined) return 1;
	return clamp01(percent ? Number.parseFloat(value) / 100 : Number.parseFloat(value));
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

const KEYWORDS = new Map<string, ParsedColor>([
	["transparent", { rgb: [0, 0, 0], alpha: 0 }],
	["white", { rgb: [1, 1, 1], alpha: 1 }],
	["black", { rgb: [0, 0, 0], alpha: 1 }],
]);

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
		KEYWORDS.get(t.toLowerCase()) ??
		hexColor(t) ??
		rgbColor(t) ??
		oklchColor(t) ??
		extra?.(t) ??
		null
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
