// ─── color-mix() and alpha compositing, for the build-time contrast check ──────
// Only the contrast warning needs these, so they live apart from `css-color.ts`: validating a role
// color is on the runtime path of `defineTheme` (seo/pwa.ts imports it), evaluation is not.

import { oklabToRgb, rgbToOklab } from "./color-space.js";
import { type ParsedColor, parseCssColor, splitTop } from "./css-color.js";
import { clamp01 } from "./math.js";

/**
 * `color-mix(in oklab|srgb, A [p%], B [q%])`, per CSS Color 5: percentages default to the
 * complement (50/50 when both are omitted); over 100% they are normalized, under 100% the result's
 * alpha is scaled by their sum; components interpolate premultiplied by alpha.
 */
function colorMix(t: string): ParsedColor | null {
	const m = /^color-mix\((.*)\)$/is.exec(t);
	if (!m) return null;
	const [space, ...stops] = splitTop(m[1]);
	const model = /^in\s+(oklab|srgb)$/i.exec(space ?? "")?.[1]?.toLowerCase();
	if (!model || stops.length !== 2) return null;
	const [a, b] = stops.map((s) => {
		// The last word, found without a pattern that walks every inner run of spaces or digits again.
		const at = s.search(/\s\S*$/);
		const pct = at < 0 ? null : /^(\d+(?:\.\d+)?|\.\d+)%$/.exec(s.slice(at + 1));
		return {
			color: evalColor(pct ? s.slice(0, at).trim() : s),
			pct: pct ? Number.parseFloat(pct[1]) : undefined,
		};
	});
	if (!a?.color || !b?.color) return null;
	const pa = a.pct ?? (b.pct === undefined ? 50 : 100 - b.pct);
	const pb = b.pct ?? 100 - pa;
	const sum = pa + pb;
	if (sum <= 0) return null;
	const norm = sum > 100 ? sum : 100;
	const [fa, fb] = [pa / norm, pb / norm];
	const alpha = clamp01(a.color.alpha * fa + b.color.alpha * fb);
	if (alpha === 0) return { rgb: [0, 0, 0], alpha: 0 };
	const [wa, wb] = [(a.color.alpha * fa) / alpha, (b.color.alpha * fb) / alpha];
	const mix = (x: number[], y: number[]) => x.map((v, i) => v * wa + (y[i] ?? 0) * wb);
	if (model === "srgb") return { rgb: mix(a.color.rgb, b.color.rgb) as ParsedColor["rgb"], alpha };
	const [L = 0, A = 0, B = 0] = mix(rgbToOklab(a.color.rgb), rgbToOklab(b.color.rgb));
	return { rgb: oklabToRgb(L, A, B), alpha };
}

/** `parseCssColor` that also evaluates `color-mix()`. */
export function evalColor(color: string): ParsedColor | null {
	return parseCssColor(color, colorMix);
}

/** Composite `fg` over an opaque `bg` the way a browser does (in encoded sRGB). */
export function compositeOver(fg: ParsedColor, bg: ParsedColor["rgb"]): ParsedColor["rgb"] {
	return fg.rgb.map((v, i) => v * fg.alpha + (bg[i] ?? 0) * (1 - fg.alpha)) as ParsedColor["rgb"];
}
