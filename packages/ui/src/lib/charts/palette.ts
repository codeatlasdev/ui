// ─── Canvas-safe series palette ───────────────────────────────────────────────
// ECharts canvas APIs (gradients, visualMap stops) reject oklch — hex/rgba only.
// One 8-color ramp per preset, brand color always first.

import type { BuiltinPresetId } from "../tokens/presets.js";
import { parseCssColor } from "../utils/css-color.js";
import { hexToOklch } from "../utils/palette-generator.js";
import { type AssignOptions, assignColors, calmRamp, scaleColors, withContrast } from "./colors.js";
import { trackTheme } from "./tokens.js";

const PRESET_PALETTES: Record<BuiltinPresetId, string[]> = {
	amber: ["#f59e0b", "#3b82f6", "#22c55e", "#ef4444", "#a78bfa", "#06b6d4", "#f97316", "#84cc16"],
	ocean: ["#0ea5e9", "#f59e0b", "#22c55e", "#ef4444", "#a78bfa", "#e879f9", "#f97316", "#84cc16"],
	crimson: ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a78bfa", "#06b6d4", "#f97316", "#84cc16"],
	cyan: ["#06b6d4", "#f59e0b", "#22c55e", "#ef4444", "#a78bfa", "#3b82f6", "#f97316", "#84cc16"],
	violet: ["#8b5cf6", "#f59e0b", "#22c55e", "#ef4444", "#3b82f6", "#06b6d4", "#f97316", "#84cc16"],
	emerald: ["#10b981", "#f59e0b", "#3b82f6", "#ef4444", "#a78bfa", "#06b6d4", "#f97316", "#84cc16"],
	rose: ["#f43f5e", "#3b82f6", "#22c55e", "#f59e0b", "#a78bfa", "#06b6d4", "#f97316", "#84cc16"],
	slate: ["#64748b", "#f59e0b", "#22c55e", "#ef4444", "#a78bfa", "#06b6d4", "#f97316", "#84cc16"],
};

/** Secondary series for brand presets: the built-in ramp minus a brand slot. */
const BRAND_REST = ["#f59e0b", "#22c55e", "#ef4444", "#a78bfa", "#06b6d4", "#f97316", "#84cc16"];

/** `--ca-*` colour token of `el` as `#rrggbb` (tokens are oklch; canvas needs hex), or null. */
function tokenHex(el: Element, name: string): string | null {
	const v = getComputedStyle(el).getPropertyValue(name).trim();
	if (!v) return null;
	const rgb = parseCssColor(canvasColor(v))?.rgb;
	if (!rgb) return null;
	return `#${rgb
		.map((n) =>
			Math.round(n * 255)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;
}

const contrastCache = new Map<string, string[]>();

/**
 * 8-color hex palette for the active preset: series colors, gradients, visualMap stops. Every colour reads
 * >= 3:1 on the card (`--ca-surface-raised`, WCAG 1.4.11): a ramp colour that does not is moved in
 * lightness (hue kept) for this theme, so a light card never gets a 2:1 amber line (#1129).
 */
export function chartPalette(scope: Element | null = null): string[] {
	if (typeof document === "undefined") return PRESET_PALETTES.amber;
	trackTheme();
	const el = scope ?? document.documentElement;
	// The nearest `data-preset` wins, like the CSS: an island's own preset, else the page's.
	const preset = el.closest("[data-preset]")?.getAttribute("data-preset") ?? "";
	const builtin = PRESET_PALETTES[preset as BuiltinPresetId];
	// Brand presets (ThemeOptions.presets) publish their hex as --ca-chart-brand.
	const brand = builtin ? "" : getComputedStyle(el).getPropertyValue("--ca-chart-brand").trim();
	const card = tokenHex(el, "--ca-surface-raised");
	let base = builtin ?? (brand ? [brand, ...BRAND_REST] : PRESET_PALETTES.amber);
	// `look: "soft"` derives the series from the brand colour instead of the built-in hues.
	if (card && getComputedStyle(el).getPropertyValue("--ca-chart-ramp").trim() === "brand")
		base = calmRamp(base[0], card);
	// A theme sets any slot of the ramp with --ca-chart-1 to --ca-chart-8.
	const ramp = base.map((c, i) => tokenHex(el, `--ca-chart-${i + 1}`) ?? c);
	if (!card) return ramp;
	const key = `${ramp.join()}|${card}`;
	let out = contrastCache.get(key);
	if (!out) {
		out = ramp.map((c) => withContrast(c, card));
		contrastCache.set(key, out);
	}
	return out;
}

/**
 * A colour per category, stable across charts: "Pix" is the same colour in every chart of the theme
 * whatever the other categories are; "Other" keys (other, outros…) share `--ca-chart-other` and nobody
 * else gets it; `fixed` pins a key. Returns `{ key: "#rrggbb" }` for ECharts `itemStyle.color`.
 */
export function assignChartColors(
	keys: readonly string[],
	options: Pick<AssignOptions, "fixed" | "otherKeys"> & { scope?: Element | null } = {}
): Record<string, string> {
	const palette = chartPalette(options.scope ?? null);
	const el = typeof document === "undefined" ? null : (options.scope ?? document.documentElement);
	// --ca-chart-other lives in the chart stylesheet; before any chart renders, its source token.
	const other =
		(el && (tokenHex(el, "--ca-chart-other") ?? tokenHex(el, "--ca-text-secondary"))) ?? "#737373";
	return assignColors(keys, { palette, other, fixed: options.fixed, otherKeys: options.otherKeys });
}

/**
 * Hex steps for a heatmap, choropleth or ranked fill: `sequential` in the brand hue (low → high value),
 * `diverging` blue ↔ orange around a neutral middle (readable with red-green colour blindness). Light
 * steps on a light card, the reverse on a dark one; adjacent steps differ in lightness by >= 0.06.
 */
export function chartScale(
	kind: "sequential" | "diverging",
	steps = 5,
	scope: Element | null = null
): string[] {
	if (typeof document === "undefined") return scaleColors(kind, steps, { hue: 55 });
	trackTheme();
	const el = scope ?? document.documentElement;
	const [first] = chartPalette(scope);
	const card = tokenHex(el, "--ca-surface-raised") ?? "#ffffff";
	return scaleColors(kind, steps, { hue: hexToOklch(first).h, dark: hexToOklch(card).l < 0.5 });
}

/** Add alpha to hex (#rrggbb) or rgb(...). oklch/color-mix returned as-is (canvas can't use them anyway). */
export function withAlpha(color: string, alpha: number): string {
	// Resolved against the chart before painting (resolve-colors.ts).
	if (color.includes("var(")) return `color-mix(in srgb, ${color} ${alpha * 100}%, transparent)`;
	if (color.startsWith("#") && color.length >= 7) {
		const r = Number.parseInt(color.slice(1, 3), 16);
		const g = Number.parseInt(color.slice(3, 5), 16);
		const b = Number.parseInt(color.slice(5, 7), 16);
		return `rgba(${r},${g},${b},${alpha})`;
	}
	if (color.startsWith("rgb")) {
		const m = color.match(/[\d.]+/g) ?? [];
		return `rgba(${m[0]},${m[1]},${m[2]},${alpha})`;
	}
	return color;
}

/**
 * `color` as `rgb()`/`rgba()` that the ECharts canvas APIs accept: theme tokens are oklch, which a visualMap stop
 * or a gradient rejects. Painted on a 1×1 canvas and read back (sRGB); hex and rgb pass through untouched.
 */
export function canvasColor(color: string): string {
	// A var() has no value without an element: resolve-colors.ts resolves it, then calls this again.
	if (typeof document === "undefined" || /^(#|rgba?\()|var\(/i.test(color.trim())) return color;
	const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	if (!ctx) return color;
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
	return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
}
