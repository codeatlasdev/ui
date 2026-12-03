/**
 * @codeatlas/ui — Parametric palette generator
 *
 * Single source of truth for the token formula.
 * Amber = generate(55, 0.21, 0.54)
 * Ocean = generate(260, 0.22, 0.50)
 * Crimson = generate(26, 0.23, 0.44)
 */

export interface PresetTokens {
	// ── Light ──────────────────────────────────────────────────
	brandMain: string;
	brandLight: string;
	brandDark: string;
	brandContrast: string;
	/** Brand-coloured text (--ca-brand-text): >= 4.5:1 on every surface and on hover/selected fills. */
	brandText: string;
	/** Background for brand-filled controls; `brandContrast` text on it is >= WCAG AA (4.5:1). */
	brandFill: string;
	/** Hover/pressed variant of `brandFill`, also >= 4.5:1 against `brandContrast`. */
	brandFillHover: string;

	surfaceSunken: string;
	surfaceBase: string;
	surfaceRaised: string;
	surfaceOverlay: string;

	textPrimary: string;
	textSecondary: string;
	textDisabled: string;
	textHint: string;

	outlineSubtle: string;
	outlineDefault: string;
	outlineStrong: string;
	/** Boundary of a field/control: >= 3:1 on every surface and on the 5% text tint of a field (WCAG 1.4.11). */
	outlineControl: string;
	/** Keyboard focus ring: >= 3:1 on every surface and on hover/selected fills (it floats 2px off a brand fill). */
	focusRing: string;
	/** Text on a fill in the ring colour (a list or menu item under the keyboard): >= 4.5:1. */
	focusRingContrast: string;
	/** Text on `--ca-semantic-error-fill` (>= 4.5:1), the pair of `brandContrast`/`brandFill`. */
	semanticErrorContrast: string;

	glassBg: string;
	glassTintUltraThin: string;
	glassTintThin: string;
	glassTint: string;
	glassTintThick: string;
	glassTintChrome: string;
	glassTintSolid: string;
	glassBorder: string;
	glassShadow: string;

	glowPrimary: string;
	glowPrimaryStrong: string;

	vibrancyLabel: string;
	vibrancySecondary: string;
	vibrancyTertiary: string;
	vibrancyFill: string;
	vibrancySeparator: string;

	scrimColor: string;
	tooltipFg: string;

	// ── Dark ───────────────────────────────────────────────────
	dark: {
		brandMain: string;
		brandLight: string;
		brandDark: string;
		brandContrast: string;
		brandText: string;
		brandFill: string;
		brandFillHover: string;

		surfaceSunken: string;
		surfaceBase: string;
		surfaceRaised: string;
		surfaceOverlay: string;

		textPrimary: string;
		textSecondary: string;
		textDisabled: string;
		textHint: string;

		outlineControl: string;
		focusRing: string;
		focusRingContrast: string;
		semanticErrorContrast: string;

		glassBg: string;

		glowPrimary: string;
		glowPrimaryStrong: string;

		vibrancyLabel: string;
		vibrancySecondary: string;
		vibrancyTertiary: string;
		vibrancyFill: string;
		vibrancySeparator: string;

		tooltipFg: string;
	};
}

/** Round to 3 decimal places */
function r(n: number) {
	return Math.round(n * 1000) / 1000;
}

/** Clamp 0–1 */
function cl(n: number) {
	return Math.max(0, Math.min(1, n));
}

// ── WCAG contrast ────────────────────────────────────────────────────────────

const WHITE = "oklch(1 0 0)";
const INK = "oklch(0.10 0 0)";
/** WCAG AA for normal text. */
const AA = 4.5;

// ── Role solvers (WCAG 1.4.3 / 1.4.11) ───────────────────────────────────────
// Tokens that must hold a ratio against known neighbours are solved, not guessed: the lightness
// is walked until the real gamut-clipped sRGB ratio clears the target on every background.

type RGB = [number, number, number];

/** OKLCH → encoded sRGB 0..1 (gamut-clipped), the space browsers blend alpha in. */
function encoded(L: number, C: number, H: number): RGB {
	const hex = oklchToHex(`oklch(${L} ${C} ${H})`);
	return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
}
const toLinear = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lumOf = (c: RGB) =>
	0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);
const ratioOf = (a: RGB, b: RGB) => {
	const [hi, lo] = [lumOf(a), lumOf(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};
const blend = (fg: RGB, a: number, bg: RGB): RGB =>
	fg.map((v, i) => v * a + bg[i] * (1 - a)) as RGB;

/** Static action fills (tokens.css): the neighbours a control is drawn next to. */
const ACTION = {
	light: { ink: [0.2, 0.2, 0.2] as RGB, hover: 0.055, selected: 0.09, disabledBg: 0.08 },
	dark: { ink: [1, 1, 1] as RGB, hover: 0.075, selected: 0.13, disabledBg: 0.1 },
};

/** Safety margin over the WCAG floor, so rounding to 3 decimals never lands under it. */
const MARGIN = 0.15;

// ── On-colours (ADR 0003, #829) ──────────────────────────────────────────────
// Text on a fill must hold WCAG AA (the legal floor) AND APCA |Lc| 60 (the comfort target for labels and
// buttons). WCAG alone approves black on a mid-tone cyan (8.3:1) that APCA rates Lc 55: tiring to read.
// APCA is a WCAG 3 draft, so its numbers live here, in one place, and a change of the draft is one edit.

/** APCA-W3 0.0.98G constants. */
const APCA = {
	blkThrs: 0.022,
	// biome-ignore lint/suspicious/noApproximativeNumericConstant: APCA's published constant is 1.414, not √2.
	blkClmp: 1.414,
	normBG: 0.56,
	normTXT: 0.57,
	revTXT: 0.62,
	revBG: 0.65,
	scale: 1.14,
	offset: 0.027,
	loClip: 0.1,
	deltaYmin: 0.0005,
};
/** The APCA target for text on a fill (labels, buttons, chips, a message bubble's label-length text). */
const LABEL_LC = 60;

const apcaY = (c: RGB) => {
	const y = 0.2126729 * c[0] ** 2.4 + 0.7151522 * c[1] ** 2.4 + 0.072175 * c[2] ** 2.4;
	return y < APCA.blkThrs ? y + (APCA.blkThrs - y) ** APCA.blkClmp : y;
};
/** APCA Lc of `text` on `bg` (both encoded sRGB 0..1): positive for dark text on light, negative for light on dark. */
function apcaOf(text: RGB, bg: RGB): number {
	const yt = apcaY(text);
	const yb = apcaY(bg);
	if (Math.abs(yb - yt) < APCA.deltaYmin) return 0;
	if (yb > yt) {
		const sapc = (yb ** APCA.normBG - yt ** APCA.normTXT) * APCA.scale;
		return sapc < APCA.loClip ? 0 : (sapc - APCA.offset) * 100;
	}
	const sapc = (yb ** APCA.revBG - yt ** APCA.revTXT) * APCA.scale;
	return sapc > -APCA.loClip ? 0 : (sapc + APCA.offset) * 100;
}

const WHITE_RGB: RGB = [1, 1, 1];
const inkRgb = (): RGB => encoded(0.1, 0, 0);
/** Text reads on the fill: WCAG AA and APCA |Lc| 60, with a margin for rounding. */
function reads(fill: RGB, text: RGB): boolean {
	return ratioOf(fill, text) >= AA + 0.05 && Math.abs(apcaOf(text, fill)) >= LABEL_LC + 0.5;
}

/**
 * Text colour and fill lightness for a brand-filled control (ADR 0003). The scheme's preferred text (white
 * in light, ink in dark) is kept if it reads on the seed's fill, else the other one is; when neither does
 * (a mid-tone: cyan, orange, teal), the FILL moves in lightness until the preferred text reads, never the
 * text: darker under white in light, lighter under ink in dark. Hue and chroma are kept and the seed stays
 * `--ca-brand-main` for accents. `hoverL` moves away from the text and reads too.
 */
function brandFillPair(
	L: number,
	C: number,
	H: number,
	scheme: "light" | "dark"
): { fillL: number; hoverL: number; contrast: string } {
	const ink = inkRgb();
	const prefer = scheme === "light" ? "white" : "ink";
	const rgbOf = (t: "white" | "ink") => (t === "white" ? WHITE_RGB : ink);
	const ok = (l: number, t: "white" | "ink") => reads(encoded(l, C, H), rgbOf(t));
	const other = prefer === "white" ? "ink" : "white";
	let text: "white" | "ink" = prefer;
	let fillL = L;
	if (!ok(L, prefer)) {
		if (ok(L, other)) text = other;
		else fillL = lift(L, prefer === "white" ? -1 : 1, (l) => ok(l, prefer));
	}
	// Hover moves away from the text (darker under white, lighter under ink); back off if it stops reading.
	const dir = text === "white" ? -1 : 1;
	let hoverL = r(cl(fillL + dir * 0.06));
	while (!ok(hoverL, text) && hoverL !== fillL) hoverL = r(hoverL - dir * 0.005);
	return { fillL, hoverL, contrast: text === "white" ? WHITE : INK };
}

/**
 * Walk lightness from `from` toward `dir` (+1 lighter, -1 darker) until `pass(L)` holds.
 * Returns the first passing step; the search range ends at pure black/white.
 */
function lift(from: number, dir: 1 | -1, pass: (L: number) => boolean): number {
	let L = from;
	while (!pass(L) && L > 0 && L < 1) L = r(cl(L + dir * 0.005));
	return L;
}

interface Neighbours {
	surfaces: RGB[];
	/** Hover/selected/disabled fills composited over each surface. */
	fills: RGB[];
}

function neighbours(scheme: "light" | "dark", surfaces: RGB[]): Neighbours {
	const a = ACTION[scheme];
	const fills = surfaces.flatMap((s) => [
		blend(a.ink, a.hover, s),
		blend(a.ink, a.selected, s),
		blend(a.ink, a.disabledBg, s),
	]);
	return { surfaces, fills };
}

/**
 * Disabled label: >= 3:1 on every surface and on the disabled fill over it (so a disabled
 * control stays legible without opacity). Same hue/chroma family as the text ramp.
 */
function solveTextDisabled(scheme: "light" | "dark", h: number, n: Neighbours): string {
	const c = scheme === "light" ? 0.008 : 0.007;
	const bgs = [...n.surfaces, ...n.fills];
	const L = lift(scheme === "light" ? 0.62 : 0.5, scheme === "light" ? -1 : 1, (l) =>
		bgs.every((b) => ratioOf(encoded(l, c, h), b) >= 3 + MARGIN)
	);
	return `oklch(${L.toFixed(3)} ${c} ${h})`;
}

/**
 * Field/control boundary: opaque ink >= 3:1 on every surface and on the 5% text tint a field
 * is filled with. Opaque (not alpha) so it does not depend on what is behind.
 */
function solveOutlineControl(scheme: "light" | "dark", h: number, n: Neighbours): string {
	const a = ACTION[scheme];
	const bgs = [...n.surfaces, ...n.surfaces.map((s) => blend(a.ink, 0.05, s))];
	const c = 0.008;
	const L = lift(scheme === "light" ? 0.62 : 0.5, scheme === "light" ? -1 : 1, (l) =>
		bgs.every((b) => ratioOf(encoded(l, c, h), b) >= 3 + MARGIN)
	);
	return `oklch(${L.toFixed(3)} ${c} ${h})`;
}

/**
 * Focus ring: brand hue, >= 3:1 on every surface and on the hover/selected fills it is drawn
 * next to. Starts at brand-main and moves toward the surface-contrast direction until it clears.
 * On a filled control the ring floats `--ca-focus-ring-offset` (2px) off the fill, so the page
 * shows between them and the fill is not an adjacent colour (WCAG 2.4.11 measures the ring
 * against the pixels next to it).
 */
function solveFocusRing(
	scheme: "light" | "dark",
	brandL: number,
	c: number,
	h: number,
	n: Neighbours
): string {
	const bgs = [...n.surfaces, ...n.fills];
	const ok = (l: number) => bgs.every((b) => ratioOf(encoded(l, c, h), b) >= 3 + MARGIN);
	const L = lift(brandL, scheme === "light" ? -1 : 1, ok);
	return `oklch(${L.toFixed(3)} ${c} ${h})`;
}

/**
 * Brand-coloured text (outlined/ghost labels, links, active nav): >= 4.5:1 on every surface and on
 * the hover/selected fills it is drawn next to. Starts at the generated brand text shade and walks
 * toward the surface-contrast direction, so a light brand (lime, yellow) gets a darkened shade of
 * its own hue instead of 1.6:1 on a near-white page, while a dark brand keeps its shade.
 */
function solveBrandText(
	scheme: "light" | "dark",
	fromL: number,
	c: number,
	h: number,
	n: Neighbours
): string {
	const bgs = [...n.surfaces, ...n.fills];
	const L = lift(fromL, scheme === "light" ? -1 : 1, (l) =>
		bgs.every((b) => ratioOf(encoded(l, c, h), b) >= AA + MARGIN)
	);
	return `oklch(${L} ${c} ${h})`;
}

/**
 * White or ink text on a fixed fill (a semantic fill a theme sets): the one that reads (WCAG AA and APCA
 * Lc 60); when both or neither do, the one that holds WCAG AA, the legal floor (#1478); then the larger
 * APCA |Lc|.
 */
export function onFill(fillL: number, fillC: number, fillH: number): string {
	const fill = encoded(fillL, fillC, fillH);
	const ink = inkRgb();
	const [w, k] = [reads(fill, WHITE_RGB), reads(fill, ink)];
	if (w !== k) return w ? WHITE : INK;
	const [wAA, kAA] = [ratioOf(fill, WHITE_RGB) >= AA, ratioOf(fill, ink) >= AA];
	if (wAA !== kAA) return wAA ? WHITE : INK;
	return Math.abs(apcaOf(WHITE_RGB, fill)) >= Math.abs(apcaOf(ink, fill)) ? WHITE : INK;
}

/** `#rrggbb` or opaque `oklch(L C H)` → OKLCH, or null for any other syntax (var(), color-mix(), names). */
function parseColor(color: string): [number, number, number] | null {
	const t = color.trim();
	if (/^#[0-9a-f]{6}$/i.test(t)) {
		const { l, c, h } = hexToOklch(t);
		return [l, c, h];
	}
	const m = t.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/);
	return m ? [+m[1], +m[2], +m[3]] : null;
}

/**
 * WCAG contrast ratio (1–21) between two opaque colours given as `#rrggbb` or `oklch(L C H)`.
 * Null when either uses another syntax (the ratio cannot be known at build time).
 */
export function contrastRatio(a: string, b: string): number | null {
	const [ca, cb] = [parseColor(a), parseColor(b)];
	if (!ca || !cb) return null;
	return ratioOf(encoded(...ca), encoded(...cb));
}

/** Static error fills (tokens.css): the same in both schemes. */
const ERROR_FILL = { l: 0.52, c: 0.2, h: 22 };

/**
 * Convert `#rrggbb` (sRGB) to OKLCH via OKLab (Björn Ottosson's matrices).
 * Hue is 0 for achromatic colors.
 */
export function hexToOklch(hex: string): { l: number; c: number; h: number } {
	const [R, G, B] = [1, 3, 5].map((i) => {
		const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	const l_ = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
	const m_ = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
	const s_ = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
	const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
	const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
	const b = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
	const c = Math.hypot(a, b);
	const h = c < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
	return { l: r(L), c: r(c), h: r(h) };
}

/** Convert an opaque `oklch(L C H)` string to `#rrggbb` (gamut-clipped). For browser chrome/canvas. */
export function oklchToHex(color: string): string {
	const m = color.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
	if (!m) throw new Error(`[codeatlasdev/ui] not an oklch() color: ${color}`);
	const [L, C, H] = [+m[1], +m[2], (+m[3] * Math.PI) / 180];
	const a = C * Math.cos(H);
	const b = C * Math.sin(H);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const lin = [
		4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
	];
	return `#${lin
		.map((v) => {
			const x = Math.max(0, Math.min(1, v));
			const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
			return Math.round(g * 255)
				.toString(16)
				.padStart(2, "0");
		})
		.join("")}`;
}

/** How much lighter the dark scheme's brand main is than the light one (so it reads on dark surfaces). */
export const DARK_BRAND_LIFT = 0.09;

/**
 * Generate a complete @codeatlas/ui preset from a single primary colour.
 *
 * @param hue     0–360   — dominant hue angle (OKLCH H)
 * @param chroma  0–0.32  — brand saturation; 0.21 is the amber baseline
 * @param lightL  0–1     — brand-main lightness in light mode; 0.54 baseline
 */
export function generatePreset(hue: number, chroma = 0.21, lightL = 0.54): PresetTokens {
	const h = r(hue % 360);
	const c = r(cl(chroma));
	const L = r(cl(lightL));

	// ── Light-mode brand ────────────────────────────────────────
	const lightFill = brandFillPair(L, c, h, "light");

	// ── Dark-mode brand (brighter so it reads on dark bg) ───────
	const darkL = r(cl(L + DARK_BRAND_LIFT));
	const darkC = r(c * 0.98);
	// Fill chroma matches brand-main; text on the fill is chosen by real WCAG contrast.
	const darkFill = brandFillPair(darkL, darkC, h, "dark");

	// Role colours solved against the surfaces they sit on (see "Role solvers").
	const surfacesL = [
		encoded(0.93, 0.003, h),
		encoded(0.955, 0.002, h),
		encoded(0.98, 0.001, h),
		encoded(0.995, 0.001, h),
	];
	const surfacesD = [
		encoded(0.115, 0.002, h),
		encoded(0.15, 0.002, h),
		encoded(0.19, 0.002, h),
		encoded(0.235, 0.002, h),
	];
	const nL = neighbours("light", surfacesL);
	const nD = neighbours("dark", surfacesD);
	const lightRing = solveFocusRing("light", L, c, h, nL);
	const darkRing = solveFocusRing("dark", darkL, darkC, h, nD);
	// Text on a fill in the ring colour: white or ink, whichever reads (the ring is `oklch(L C H)`).
	const onRing = (ring: string) => {
		const [l, rc, rh] = parseColor(ring) as [number, number, number];
		return onFill(l, rc, rh);
	};
	const errorContrast = onFill(ERROR_FILL.l, ERROR_FILL.c, ERROR_FILL.h);

	// Glass bg uses hue for light, neutral for dark
	const glassBg = `oklch(${r(cl(0.97))} 0.003 ${h} / 0.82)`;

	return {
		// ── Light brand ───────────────────────────────────────────
		brandMain: `oklch(${L} ${c} ${h})`,
		brandLight: `oklch(${r(cl(L + 0.09))} ${r(c * 0.9)} ${h})`,
		brandDark: `oklch(${r(cl(L - 0.11))} ${r(c * 0.95)} ${h})`,
		brandContrast: lightFill.contrast,
		brandText: solveBrandText("light", r(cl(L - 0.11)), r(c * 0.95), h, nL),
		brandFill: `oklch(${lightFill.fillL} ${c} ${h})`,
		brandFillHover: `oklch(${lightFill.hoverL} ${r(c * 0.95)} ${h})`,

		// ── Light surfaces (very low chroma tint) ─────────────────
		surfaceSunken: `oklch(0.930 0.003 ${h})`,
		surfaceBase: `oklch(0.955 0.002 ${h})`,
		surfaceRaised: `oklch(0.980 0.001 ${h})`,
		surfaceOverlay: `oklch(0.995 0.001 ${h})`,

		// ── Light text ────────────────────────────────────────────
		textPrimary: `oklch(0.200 0.004 ${h})`,
		textSecondary: `oklch(0.420 0.010 ${h})`,
		textDisabled: solveTextDisabled("light", h, nL),
		textHint: `oklch(0.420 0.010 ${h})`,

		// ── Outlines ─────────────────────────────────────────────
		outlineSubtle: "oklch(0 0 0 / 0.08)",
		outlineDefault: "oklch(0 0 0 / 0.16)",
		outlineStrong: "oklch(0 0 0 / 0.30)",
		outlineControl: solveOutlineControl("light", h, nL),
		focusRing: lightRing,
		focusRingContrast: onRing(lightRing),
		semanticErrorContrast: errorContrast,

		// ── Glass (light) ─────────────────────────────────────────
		glassBg,
		glassTintUltraThin: `oklch(0.970 0.003 ${h} / 0.15)`,
		glassTintThin: `oklch(0.970 0.003 ${h} / 0.22)`,
		glassTint: `oklch(0.970 0.003 ${h} / 0.32)`,
		glassTintThick: `oklch(0.975 0.003 ${h} / 0.52)`,
		glassTintChrome: `oklch(0.980 0.002 ${h} / 0.72)`,
		glassTintSolid: `oklch(0.960 0.004 ${h})`,
		glassBorder: "oklch(0.700 0 0 / 0.28)",
		glassShadow: "0 2px 8px oklch(0 0 0 / 0.06)",

		// ── Glow (light) ──────────────────────────────────────────
		glowPrimary: `oklch(${L} ${c} ${h} / 0.12)`,
		glowPrimaryStrong: `oklch(${L} ${c} ${h} / 0.22)`,

		// ── Vibrancy (light) ──────────────────────────────────────
		vibrancyLabel: `oklch(0.18 0.010 ${h} / 0.85)`,
		vibrancySecondary: `oklch(0.18 0.010 ${h} / 0.50)`,
		vibrancyTertiary: `oklch(0.18 0.010 ${h} / 0.25)`,
		vibrancyFill: `oklch(0.18 0.010 ${h} / 0.10)`,
		vibrancySeparator: `oklch(0.18 0.010 ${h} / 0.05)`,

		scrimColor: `oklch(0.12 0.010 ${h} / 0.38)`,
		tooltipFg: `oklch(0.970 0.003 ${h})`,

		// ── Dark ──────────────────────────────────────────────────
		dark: {
			brandMain: `oklch(${darkL} ${r(c * 0.98)} ${h})`,
			brandLight: `oklch(${r(cl(darkL + 0.09))} ${r(c * 0.87)} ${h})`,
			brandDark: `oklch(${r(cl(darkL - 0.11))} ${r(c * 0.97)} ${h})`,
			brandContrast: darkFill.contrast,
			brandText: solveBrandText("dark", r(cl(darkL + 0.09)), r(c * 0.87), h, nD),
			brandFill: `oklch(${darkFill.fillL} ${darkC} ${h})`,
			brandFillHover: `oklch(${darkFill.hoverL} ${r(c * 0.97)} ${h})`,

			surfaceSunken: `oklch(0.115 0.002 ${h})`,
			surfaceBase: `oklch(0.150 0.002 ${h})`,
			surfaceRaised: `oklch(0.190 0.002 ${h})`,
			surfaceOverlay: `oklch(0.235 0.002 ${h})`,

			textPrimary: `oklch(0.940 0.003 ${h})`,
			textSecondary: `oklch(0.730 0.007 ${h})`,
			textDisabled: solveTextDisabled("dark", h, nD),
			textHint: `oklch(0.700 0.008 ${h})`,

			outlineControl: solveOutlineControl("dark", h, nD),
			focusRing: darkRing,
			focusRingContrast: onRing(darkRing),
			semanticErrorContrast: errorContrast,

			glassBg: "oklch(0.14 0 0 / 0.80)",

			glowPrimary: `oklch(${darkL} ${c} ${h} / 0.16)`,
			glowPrimaryStrong: `oklch(${darkL} ${c} ${h} / 0.32)`,

			vibrancyLabel: `oklch(0.93 0.005 ${h} / 0.85)`,
			vibrancySecondary: `oklch(0.93 0.005 ${h} / 0.50)`,
			vibrancyTertiary: `oklch(0.93 0.005 ${h} / 0.25)`,
			vibrancyFill: `oklch(0.93 0.005 ${h} / 0.10)`,
			vibrancySeparator: `oklch(0.93 0.005 ${h} / 0.05)`,

			tooltipFg: `oklch(0.93 0.005 ${h})`,
		},
	};
}

/** CSS custom properties of one preset, per scheme. */
export type TokenMap = Record<`--ca-${string}`, string>;

// camelCase PresetTokens key → --ca-kebab-case
const cssVar = (k: string) => `--ca-${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}` as const;

/**
 * Neutral dark tokens re-declared in every dark block so light preset values never cascade in. The
 * glass edge and shadow are the exception in the built-in files (`SHARED_NEUTRALS`, theme/define.ts):
 * no light preset block declares them, so `.dark` already wins by inheritance and a copy is dead bytes.
 */
export const NEUTRAL_DARK: TokenMap = {
	"--ca-outline-subtle": "oklch(1 0 0 / 0.08)",
	"--ca-outline-default": "oklch(1 0 0 / 0.14)",
	"--ca-outline-strong": "oklch(1 0 0 / 0.26)",
	"--ca-glass-tint-ultra-thin": "oklch(0.20 0 0 / 0.22)",
	"--ca-glass-tint-thin": "oklch(0.22 0 0 / 0.34)",
	"--ca-glass-tint": "oklch(0.24 0 0 / 0.44)",
	"--ca-glass-tint-thick": "oklch(0.20 0 0 / 0.65)",
	"--ca-glass-tint-chrome": "oklch(0.16 0 0 / 0.85)",
	"--ca-glass-tint-solid": "oklch(0.18 0 0)",
	"--ca-glass-border": "oklch(1 0 0 / 0.18)",
	"--ca-glass-shadow": "0 4px 16px oklch(0 0 0 / 0.35)",
	"--ca-scrim-color": "oklch(0 0 0 / 0.50)",
};

/** Flatten generated tokens into `--ca-*` maps for the light and dark blocks. */
export function presetVars(tokens: PresetTokens): { light: TokenMap; dark: TokenMap } {
	const { dark: d, ...l } = tokens;
	const light: TokenMap = {};
	for (const [k, v] of Object.entries(l)) light[cssVar(k)] = v;
	const dark: TokenMap = {};
	for (const [k, v] of Object.entries(d)) dark[cssVar(k)] = v;
	return { light, dark: { ...dark, ...NEUTRAL_DARK } };
}

/**
 * What the role tokens are for, in the words tooling should show. The built-in preset files carry these
 * as comments in `presets/amber.css` only (scripts/build-themes.ts): that is the canonical file the token
 * manifest reads as `description`. The other presets and the inline brand presets stay comment-free to
 * keep the shipped CSS and the `<head>` small.
 */
export const TOKEN_DOCS: Record<string, string> = {
	"--ca-brand-text":
		"Brand-coloured text (outlined/ghost labels, links, active nav): >= 4.5:1 on every surface and on the hover/selected fills, solved per preset and scheme. Never use --ca-brand-main for text.",
	"--ca-text-disabled":
		"Label of disabled controls only; never information (use --ca-text-hint to de-emphasise). >= 3:1 on every surface and on the disabled fill.",
	"--ca-outline-control":
		"Boundary of a field or control (text field, select, checkbox box): >= 3:1 on every surface and on the 5% field tint (WCAG 1.4.11). --ca-outline-subtle is for dividers.",
	"--ca-focus-ring":
		"Keyboard focus ring and focus border: >= 3:1 on every surface and on the hover/selected fills. Components read this, never --ca-brand-main.",
	"--ca-semantic-error-contrast":
		"Text colour for --ca-semantic-error-fill (>= 4.5:1), the way --ca-brand-contrast pairs with --ca-brand-fill. Re-theming the fill means re-setting this.",
};

/** Render one CSS rule from a declaration map. */
export function cssBlock(
	selector: string,
	vars: Record<string, string>,
	docs?: Record<string, string>
): string {
	const body = Object.entries(vars)
		.map(([k, v]) => (docs?.[k] ? `  /* ${docs[k]} */\n  ${k}: ${v};` : `  ${k}: ${v};`))
		.join("\n");
	return `${selector} {\n${body}\n}`;
}

/** Emit the CSS block for a named preset (or null for inline injection).
 *  Pass rootSel/darkSel to use custom selectors (e.g. for scoped preview). */
export function tokensToCSS(
	tokens: PresetTokens,
	name: string | null,
	rootSel?: string,
	darkSel?: string
): string {
	const sel = rootSel ?? (name ? `[data-preset="${name}"]` : ":root");
	const dsel = darkSel ?? (name ? `.dark[data-preset="${name}"]` : ".dark");
	const { light, dark } = presetVars(tokens);
	return `${cssBlock(sel, light)}\n${cssBlock(dsel, dark)}`;
}
