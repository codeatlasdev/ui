// ─── defineTheme: typed theme object → deterministic CSS ─────────────────────
// MUI-style: `defineTheme()` resolves a partial definition once; `themeCSS()`
// compiles it to one CSS string (same input → same output), injected by
// themeHead before any stylesheet. No runtime style insertion per render.

import {
	cssBlock,
	DARK_BRAND_LIFT,
	generatePreset,
	hexToOklch,
	oklchToHex,
	onFill,
	presetVars,
	type TokenMap,
} from "../utils/palette-generator.js";
import type { PerfPreference } from "../utils/perf.js";
import { BUILTIN_PRESETS, type BuiltinPresetSource } from "./builtins.js";
import { type ComponentTokens, componentTokens } from "./components.js";
import {
	type ColorValue,
	domainTokens,
	type PresetTokenGroups,
	roleColor,
} from "./preset-tokens.js";
import { PUBLIC_TOKEN_LIST } from "./public-tokens.js";

export type {
	AvatarTokens,
	ButtonSizeTokens,
	ButtonTokens,
	CardTokens,
	ComponentTokens,
	EmptyStateTokens,
	FieldTokens,
	FieldVariant,
	IconButtonTokens,
	KbdTokens,
	SegmentedTokens,
	SwitchSizeTokens,
	SwitchTokens,
	TextAreaTokens,
} from "./components.js";

export type ColorScheme = "light" | "dark" | "system";
/** Surface material, the `defaultStyle` knob of the theme (default `solid`). glass/frosted blur the backdrop and are opt-in; the rest are opaque. */
export type SurfaceStyle =
	| "glass"
	| "frosted"
	| "solid"
	| "flat"
	| "outlined"
	| "neumorphic"
	| "clay"
	| "tonal"
	| "chrome";

export const SCHEMES: readonly ColorScheme[] = ["light", "dark", "system"];
export const STYLES: readonly SurfaceStyle[] = [
	"glass",
	"frosted",
	"solid",
	"flat",
	"outlined",
	"neumorphic",
	"clay",
	"tonal",
	"chrome",
];
/**
 * Deps that must be bundled for SSR: they ship raw .svelte files or extensionless ESM.
 * Vite's own Svelte-library detection misses them when the package manager links them from
 * a global store (bun's isolated linker), and Node then fails on `.svelte`.
 */
export const SSR_NO_EXTERNAL = [
	"@lucide/svelte",
	"@tanstack/svelte-table",
	"@tanstack/table-core",
	"shiki",
];

export const BUILTIN_IDS: readonly string[] = BUILTIN_PRESETS.map((p) => p.id);

/**
 * Hand-picked colors for one scheme of a preset, by role. Every role is optional: unset roles
 * keep the generated value. Use it to port an existing palette (a terminal or editor theme)
 * without touching raw `--ca-*` tokens. A role is any CSS color (`#rrggbb`, `oklch(1 0 0 / 0.62)`,
 * `rgb()`, `color-mix()`) or `{ color, alpha }`; a translucent role follows the surface behind it,
 * and the build measures text roles after compositing it (see `presetContrastIssues`).
 */
export interface SchemeColors {
	/** Brand for this scheme as `#rrggbb`; brand fills, text and glows are regenerated from it for this scheme (the dark ramp is solved against the dark surfaces, not copied from the light one). */
	brand?: `#${string}`;
	/** Background of `Button variant="filled"` and other brand-filled controls (--ca-brand-fill). Defaults to a fill darkened until white text reaches AA. */
	brandFill?: ColorValue;
	/** Hover/pressed variant of `brandFill` (--ca-brand-fill-hover). */
	brandFillHover?: ColorValue;
	/** Text on `brandFill` (--ca-brand-contrast). The build warns when the pair is under 4.5:1. */
	brandContrast?: ColorValue;
	/** Page background (--ca-surface-base, also the browser chrome color): `#rrggbb` or `oklch()`. */
	background?: ColorValue;
	/** Wells, inputs, code blocks (--ca-surface-sunken). */
	sunken?: ColorValue;
	/** Cards and panels (--ca-surface-raised). */
	surface?: ColorValue;
	/** Menus, dialogs, popovers (--ca-surface-overlay). */
	overlay?: ColorValue;
	text?: ColorValue;
	textSecondary?: ColorValue;
	textHint?: ColorValue;
	textDisabled?: ColorValue;
	borderSubtle?: ColorValue;
	border?: ColorValue;
	borderStrong?: ColorValue;
	/** Edge of a field or control (--ca-outline-control: neutral outlined Button, TextField, Select, Checkbox box). Measured at 3:1 on every surface after compositing alpha (WCAG 1.4.11). Defaults to a value generated from the brand hue. */
	borderControl?: ColorValue;
	/** Brand-coloured text: outlined and ghost labels, links, active nav (--ca-brand-text). Measured at 4.5:1 on every surface. Defaults to a value solved from the brand. */
	brandText?: ColorValue;
	/** Keyboard focus ring (--ca-focus-ring). Measured at 3:1 on every surface (WCAG 1.4.11). Defaults to a value solved from the brand. */
	focusRing?: ColorValue;
	/** Hover fill of rows, items and ghost controls (--ca-action-hover); may be translucent. Text is measured over it. */
	hover?: ColorValue;
	/** Selected fill (--ca-action-selected); may be translucent. Text is measured over it. */
	selected?: ColorValue;
	/** Fourth surface step above `overlay`: Popover, DropdownMenu, Select, Combobox, Dialog and Toast (--ca-surface-floating). Unset keeps `overlay`. */
	floating?: ColorValue;
	success?: ColorValue;
	warning?: ColorValue;
	info?: ColorValue;
	error?: ColorValue;
	/** Solid destructive fill (--ca-semantic-error-fill: `Button variant="destructive"`, error badges). `error` stays the feedback colour for text and borders; a light red there cannot also be the fill. Defaults to `error` when that is an opaque `oklch()`, else the stylesheet fill. */
	errorFill?: ColorValue;
	/** Label on `errorFill` (--ca-semantic-error-contrast). Unset: white or ink, whichever reads better on the fill. The build warns when the pair is under 4.5:1. */
	errorContrast?: ColorValue;
	/** Muted background of a subtle status surface (--ca-semantic-success-muted: `Badge subtle`, `Alert`, `Callout`, `Chip`, `StatusChip`), with its text in `successFg`. Unset keeps the tint derived from `success`. */
	successMuted?: ColorValue;
	/** Text on `successMuted` (--ca-semantic-success-fg). The build measures the pair at 4.5:1. */
	successFg?: ColorValue;
	/** Muted background of the warning status surfaces (--ca-semantic-warning-muted); see `successMuted`. */
	warningMuted?: ColorValue;
	/** Text on `warningMuted` (--ca-semantic-warning-fg). */
	warningFg?: ColorValue;
	/** Muted background of the info status surfaces (--ca-semantic-info-muted); see `successMuted`. */
	infoMuted?: ColorValue;
	/** Text on `infoMuted` (--ca-semantic-info-fg). */
	infoFg?: ColorValue;
	/** Muted background of the error status surfaces (--ca-semantic-error-muted); see `successMuted`. */
	errorMuted?: ColorValue;
	/** Text on `errorMuted` (--ca-semantic-error-fg). */
	errorFg?: ColorValue;
	/** Muted background of the neutral Badge (--ca-semantic-neutral-muted); see `successMuted`. */
	neutralMuted?: ColorValue;
	/** Text on `neutralMuted` (--ca-semantic-neutral-fg). */
	neutralFg?: ColorValue;
}

export const ROLE_TOKENS: Record<Exclude<keyof SchemeColors, "brand">, string> = {
	brandFill: "--ca-brand-fill",
	brandFillHover: "--ca-brand-fill-hover",
	brandContrast: "--ca-brand-contrast",
	background: "--ca-surface-base",
	sunken: "--ca-surface-sunken",
	surface: "--ca-surface-raised",
	overlay: "--ca-surface-overlay",
	text: "--ca-text-primary",
	textSecondary: "--ca-text-secondary",
	textHint: "--ca-text-hint",
	textDisabled: "--ca-text-disabled",
	borderSubtle: "--ca-outline-subtle",
	border: "--ca-outline-default",
	borderStrong: "--ca-outline-strong",
	borderControl: "--ca-outline-control",
	brandText: "--ca-brand-text",
	focusRing: "--ca-focus-ring",
	hover: "--ca-action-hover",
	selected: "--ca-action-selected",
	floating: "--ca-surface-floating",
	success: "--ca-semantic-success",
	warning: "--ca-semantic-warning",
	info: "--ca-semantic-info",
	error: "--ca-semantic-error",
	errorFill: "--ca-semantic-error-fill",
	errorContrast: "--ca-semantic-error-contrast",
	successMuted: "--ca-semantic-success-muted",
	successFg: "--ca-semantic-success-fg",
	warningMuted: "--ca-semantic-warning-muted",
	warningFg: "--ca-semantic-warning-fg",
	infoMuted: "--ca-semantic-info-muted",
	infoFg: "--ca-semantic-info-fg",
	errorMuted: "--ca-semantic-error-muted",
	errorFg: "--ca-semantic-error-fg",
	neutralMuted: "--ca-semantic-neutral-muted",
	neutralFg: "--ca-semantic-neutral-fg",
};

/** A preset generated from one sRGB hex color (e.g. the logo color). */
export interface PresetDefinition {
	/** Value for `data-preset`. Must not clash with a built-in preset id. */
	id: string;
	/** Brand color as `#rrggbb`. Hue, chroma and lightness are derived from it. */
	color: `#${string}`;
	label?: string;
	/** Per-scheme role colors on top of the generated palette. */
	colors?: { light?: SchemeColors; dark?: SchemeColors };
	/**
	 * Domain tokens that are not UI roles (funnel status, score tier, contact channel, map pins):
	 * `tokens.status.new` emits `--ca-token-status-new` (+ `-subtle`, `-contrast`) per scheme, and
	 * `tokenRgba("status.new")` (`@codeatlasdev/ui/tokens`) reads it as `[r, g, b, a]`.
	 */
	tokens?: PresetTokenGroups;
	/** Size roles for this preset, in both schemes. */
	sizes?: PresetSizes;
}

export interface PresetSizes {
	/** Text-entry font size (--ca-input-font-size), e.g. `"0.875rem"`. Touch and narrow screens still get `max(16px, …)` so iOS Safari does not zoom into focused fields. */
	inputFontSize?: string;
}

/** Page background pattern. mesh = brand glow gradients (drawn by the glass and frosted materials); the rest are flat paper. */
export type Paper = "mesh" | "plain" | "grid" | "dots" | "lines";

/** Metrics of the fallback face, from the font's own tables, so the swap does not shift layout. */
export interface FontFallbackMetrics {
	/** `size-adjust`, e.g. `"104.6%"` or `1.046`. */
	sizeAdjust?: string | number;
	/** `ascent-override`, e.g. `"92%"`. */
	ascent?: string;
	/** `descent-override`, e.g. `"24%"`. */
	descent?: string;
	/** `line-gap-override`, e.g. `"0%"`. */
	lineGap?: string;
}

/** A self-hosted web font. Emits `@font-face`, an optional preload and a metric-matched fallback face. */
export interface FontDescriptor {
	/** Family name used in `font-family`. */
	family: string;
	/** URL of the woff2 file. */
	src: string;
	/** A single weight or a variable range, e.g. `400` or `"100 900"`. @default 400 */
	weight?: number | string;
	/** @default "normal" */
	style?: "normal" | "italic";
	/** @default "swap" */
	display?: "auto" | "block" | "swap" | "fallback" | "optional";
	/** Emit `<link rel="preload" as="font" crossorigin>` in `themeHead`. Use for above-the-fold fonts only. @default false */
	preload?: boolean;
	/** System font the fallback face is built from, e.g. `"Arial"`. Needed for `fallbackMetrics`. */
	fallback?: string;
	/** With `fallback`: declares `"<family> Fallback"` with these metrics (zero layout shift on swap). */
	fallbackMetrics?: FontFallbackMetrics;
	/** Generic family appended last. @default "sans-serif" */
	generic?: string;
}

/** A font stack string (existing behavior) or a self-hosted font descriptor. */
export type FontSpec = string | FontDescriptor;

/**
 * Spacing density: a multiplier of the 4px unit, or a named step. `"auto"` is comfortable under a
 * coarse pointer (touch targets stay 44px) and compact under a fine one (mouse, trackpad), where
 * spacing, control heights and body text shrink together (#999).
 */
export type Density = "compact" | "comfortable" | "airy" | "auto" | number;

/** Shadow model: how elevation is drawn. */
export type ElevationModel = "soft" | "none" | "hard" | "glow";

/** The named type roles. Each is a size / leading / tracking / weight bundle. */
export const TYPE_ROLES = ["title", "heading", "body", "label", "caption", "num"] as const;
export type TypeRole = (typeof TYPE_ROLES)[number];

/** One type role. Every part is optional: unset parts keep the default of the role. */
export interface TypeRoleSpec {
	/** Font size as a CSS length (`"13px"`, `"0.8125rem"`). It replaces the default, which scales with `typography.scale`. */
	size?: string;
	/** Line height: a unitless number (`1.25`) or a CSS length. */
	leading?: number | string;
	/** Letter spacing (`"0"`, `"0.01em"`). */
	tracking?: string;
	/** Font weight, 1 to 1000. */
	weight?: number;
}

/**
 * The type scale by role: `title`, `heading`, `body`, `label`, `caption` and `num` (counts and times,
 * with tabular digits). Library components that read `--ca-font-size-label`, `-body1` and `-caption`
 * or `--ca-label-tracking` follow, so one entry restyles the app.
 */
export type TypeScale = Partial<Record<TypeRole, TypeRoleSpec>>;

export interface TypographyOptions {
	/** Multiplier on the whole UI type scale. @default 1 */
	scale?: number;
	weights?: Partial<Record<"regular" | "medium" | "semibold" | "bold" | "heading", number>>;
	/** Heading letter-spacing, e.g. "-0.02em" (tight) or "0.04em" (wide). */
	headingTracking?: string;
	headingCase?: "none" | "uppercase";
	/** Display text role (`Heading size="display"`) letter-spacing, e.g. "-0.055em". @default the heading tracking */
	displayTracking?: string;
	/** Display text role line-height (unitless), e.g. 0.84. @default 1.05 */
	displayLeading?: number;
	/** Fluid size of each display step (`Heading size="display" | "display-2" | "display-3"`): any CSS length, `clamp()` allowed. Writes `--ca-font-size-display-1/2/3`. @default the built-in ramps */
	displaySizes?: { 1?: string; 2?: string; 3?: string };
	labelTracking?: string;
	labelCase?: "none" | "uppercase";
	/** Body line-height. @default 1.55 */
	lineHeight?: number;
	/** Max line length of running text (`--ca-measure`, read by `.ca-measure`), e.g. "60ch". A ch is the width of the font's "0": in a proportional sans about 1.4 letters fit in one. @default "52ch" (~75 characters a line in the default sans) */
	measure?: string;
}

export interface MotionOptions {
	/** Multiplier on every duration (0 = instant, 1.5 = slower). @default 1 */
	scale?: number;
	/** Default easing personality for --ca-ease-standard. */
	easing?: "standard" | "emphasized" | "spring" | "linear" | "steps";
	/**
	 * `"none"`: dialogs, drawers, sheets, menus, popovers, tooltips and toasts appear and leave in
	 * place (no fade, slide or zoom), while hover/focus color transitions keep `scale`. Sets
	 * `--ca-enter-scale: 0`. @default "default"
	 */
	enter?: "default" | "none";
}

/**
 * The Liquid Glass values of an app, written once (#1226). They apply under `data-style="glass"` only, so the
 * opaque default never blurs. A part left out keeps the stylesheet value.
 */
export interface GlassOptions {
	/** Blur radius of the regular tier, a px/rem/em length. Writes `--ca-blur-regular` with `saturate`. @default "22px" */
	blur?: string;
	/** Saturation of the regular tier, a percentage. @default "180%" */
	saturate?: string;
	/** Opacity of the regular fill, 0 to 1 (`--ca-glass-tint`, over `--ca-surface-raised`). */
	fill?: number;
	/**
	 * Opacity of the fill under overlays that carry text (`--ca-overlay-bg`), 0 to 1. The build measures the text
	 * over it against a white and a black page and reports a ratio under 4.5:1 (`presetContrastIssues`).
	 */
	overlayFill?: number;
	/** The glass edge, always an inset `box-shadow` (`--ca-surface-glass-edge`): `specular` top highlight, `outline` full hairline, `none`. */
	edge?: "specular" | "outline" | "none";
}

export interface ThemeDefinition {
	/** Brand presets, emitted inline so they paint with the first frame. Built-ins are always available. */
	presets: PresetDefinition[];
	/** Preset applied until the user picks one. @default "amber" */
	defaultPreset: string;
	/** Scheme applied until the user picks one. @default "dark" */
	defaultScheme: ColorScheme;
	/** Surface material applied until the user picks one. @default "solid" */
	defaultStyle: SurfaceStyle;
	/** Fonts for --ca-font-sans (body), --ca-font-mono and --ca-font-display. A string is a plain stack. */
	fonts: { display?: FontSpec; body?: FontSpec; mono?: FontSpec };
	/** Radius multiplier (0 = square corners, 2 = very round). 0.8 makes `--ca-radius-md` 8px. Also scales `--ca-radius-round` (swatches, pips, dots, chips), so 0 squares those too. @default 0.8 */
	radius: number;
	/** Corner role used by buttons, fields and chips. @default "md" */
	controlRadius: "xs" | "sm" | "md" | "lg" | "xl" | "pill";
	/** Spacing density. compact = 0.75, comfortable = 1, airy = 1.25. @default "comfortable" */
	density: Density;
	/** Border weights in px. @default { width: 1, strong: 2 } */
	border: { width?: number; strong?: number };
	typography: TypographyOptions;
	/** Named type scale by role (`label`, `num`, …): size, leading, tracking and weight, overriding the defaults everywhere. */
	type: TypeScale;
	/** How elevation is drawn. hard = offset shadows with no blur (Neobrutalism). @default "soft" */
	elevation: ElevationModel;
	motion: MotionOptions;
	/** Icon stroke width (Lucide). @default 1.75 */
	iconStroke: number;
	/** Film-grain texture over the page background, 0 to 0.12. @default 0 */
	noise: number;
	/** Page background pattern. Flat patterns use --ca-outline-subtle, so they follow the preset. @default "plain" */
	paper: Paper;
	/** Liquid Glass values: blur, saturation, fills and edge of the `glass` style, in one object. Unset: the stylesheet values. */
	glass?: GlassOptions;
	/**
	 * Performance mode (#665): `low` drops every blur, makes fills opaque and flattens large shadows; `auto`
	 * decides per device before first paint (`lowPerformance`) and also drops blur while the page holds
	 * `data-ca-live-media`. The user's choice (`perf.set`) is stored and wins. Unset: always high, and the
	 * init script carries no code for it.
	 */
	performance?: PerfPreference;
	/**
	 * Component tokens (`--ca-btn-*`, `--ca-icon-btn-*`, `--ca-kbd-*`): weight, tracking, line-height,
	 * gap, padding and size per component, without a selector against a `.ca-*` class. Unset, a
	 * component keeps its default look. Applied before `overrides`.
	 */
	components: ComponentTokens;
	/**
	 * Map an existing design system onto the kit: `{ "--ca-brand-main": "var(--acme-primary)" }`. One block is emitted
	 * on `:root, [data-preset], [data-theme-scope], [data-ca-tokens]`, so it wins over the built-in presets in every
	 * scope. Keys must be public `--ca-*` tokens (`tokens.json` marks them): an unknown key throws at build, naming it.
	 * Values are written as is, so `var()` of the foreign token follows its own light and dark. Applied before `overrides`.
	 */
	aliases: Record<string, string>;
	/** Raw token overrides per scheme. Applied last. */
	overrides: { light?: TokenMap; dark?: TokenMap };
	/**
	 * What the build does with a hand-set colour role under WCAG AA (`presetContrastIssues`): `warn` prints each
	 * finding, `error` fails the build (`caThemePlugin`, `caUI`) with every pair, scheme and measured ratio. @default "warn"
	 */
	contrast: "warn" | "error";
	/**
	 * Page background of the brand in each scheme (`defineBrand(...).canvas`), `#rrggbb`: it is the browser chrome
	 * (`<meta name="theme-color">`) for every preset and the background of `SplashScreen` (`--ca-canvas`). Unset,
	 * each preset's own surface is used for both.
	 */
	canvas?: { light: `#${string}`; dark: `#${string}` };
}

export interface ResolvedTheme extends ThemeDefinition {
	/** Every valid `data-preset` value: built-ins + brand presets. */
	known: string[];
	/** Hex of --ca-surface-base per preset and scheme, for `<meta name="theme-color">`. */
	themeColor: Record<string, { light: string; dark: string }>;
}

/** The scopes the kit declares tokens on: one alias block over all of them beats a preset rule on any. */
const ALIAS_SELECTOR = ":root,\n[data-preset],\n[data-theme-scope],\n[data-ca-tokens]";
/** An alias value is one declaration value: no `;`, braces or tag openers that could leave the block. */
const ALIAS_VALUE = /^[^;{}<]+$/;

/** Reject an alias map with a key that is not a public token, or a value that could close the declaration. */
function checkAliases(aliases: Record<string, string>): void {
	const entries = Object.entries(aliases);
	if (!entries.length) return;
	const known = new Set(PUBLIC_TOKEN_LIST.split(/\s+/).map((n) => `--ca-${n}`));
	for (const [key, value] of entries) {
		if (!known.has(key))
			throw new Error(
				`[codeatlasdev/ui] aliases: "${key}" is not a public --ca-* token (see @codeatlasdev/ui/tokens.json, entries with "public": true)`
			);
		if (typeof value !== "string" || !ALIAS_VALUE.test(value.trim()))
			throw new Error(
				`[codeatlasdev/ui] aliases["${key}"]: ${JSON.stringify(value)} must be one CSS value like "var(--acme-primary)", without ";", "{", "}" or "<"`
			);
	}
}

/**
 * The colour roles a theme provides (the brand and every `ROLE_TOKENS` token) that `aliases` leaves unmapped,
 * so a half-mapped design system does not silently keep the preset's colours. Empty when no colour role is
 * aliased: a map that only sets radius or fonts is complete.
 */
export function missingAliases(aliases: Record<string, string>): string[] {
	const roles = ["--ca-brand-main", ...Object.values(ROLE_TOKENS)];
	return roles.some((r) => r in aliases) ? roles.filter((r) => !(r in aliases)) : [];
}

const HEX = /^#[0-9a-f]{6}$/i;
/** A plain length (`14px`, `0.875rem`): it lands inside `max(16px, …)`, so no function or declaration syntax. */
const CSS_LENGTH = /^\d*\.?\d+(px|rem|em)$/;

/** A percentage with no function or declaration syntax: `180%`, `150.5%`. */
const CSS_PERCENT = /^\d*\.?\d+%$/;
const GLASS_EDGES: readonly NonNullable<GlassOptions["edge"]>[] = ["specular", "outline", "none"];

/** Reject a `glass` option that could leave its declaration or is outside its range. */
function checkGlass(g: GlassOptions): void {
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
function glassCSS(g: GlassOptions): string {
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
const DEFAULT_RADIUS = 0.8;
const DEFAULT_ICON_STROKE = 1.75;
const DEFAULT_HEADING_WEIGHT = 600;
/** Materials whose stylesheet draws the page mesh (base.css); `paper: "plain"` must switch it off there. */
const MESH_STYLES: readonly SurfaceStyle[] = ["glass", "frosted"];

/** Tones with a solid fill and a label of their own: `--ca-semantic-<tone>-fill` + `-contrast`. */
const SOLID_TONES = "error success warning info".split(" ");

/**
 * Solid fill and label for each tone of a hand-set map: an opaque `--ca-semantic-<tone>` colour (or an
 * explicit `-fill`) becomes that tone's fill, and `-contrast` is white or ink, whichever reads better
 * on it, like `--ca-brand-contrast` for the brand fill. A map that sets neither keeps the stylesheet's pair.
 */
function withSemanticContrast<T extends Record<string, string>>(vars?: T): T {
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
	return out as T;
}

/** Light/dark token maps (with `color-scheme`) for a built-in or brand preset. */
export function presetTokens(src: BuiltinPresetSource | PresetDefinition) {
	let vars: { light: TokenMap; dark: TokenMap };
	if ("hue" in src) {
		const g = presetVars(generatePreset(src.hue, src.chroma, src.lightL));
		vars = {
			light: { ...g.light, ...withSemanticContrast(src.overrides.light) },
			dark: { ...g.dark, ...withSemanticContrast(src.overrides.dark) },
		};
	} else {
		if (!HEX.test(src.color))
			throw new Error(`[codeatlasdev/ui] preset "${src.id}": color must be #rrggbb`);
		const { l, c, h } = hexToOklch(src.color);
		const g = presetVars(generatePreset(h, c, l));
		vars = {
			light: {
				"--ca-chart-brand": src.color,
				...g.light,
				...withSemanticContrast(roleTokens(src, "light")),
			},
			dark: { ...g.dark, ...withSemanticContrast(roleTokens(src, "dark")) },
		};
	}
	const tokens = "hue" in src ? undefined : domainTokens(src.id, src.tokens);
	const light: Record<string, string> = {
		"color-scheme": "light",
		...vars.light,
		...tokens?.light,
	};
	const dark: Record<string, string> = { "color-scheme": "dark", ...vars.dark, ...tokens?.dark };
	return { light, dark };
}

/** Tokens for a preset's hand-picked role colors in one scheme (see SchemeColors). */
function roleTokens(src: PresetDefinition, scheme: "light" | "dark"): TokenMap {
	const colors = src.colors?.[scheme];
	if (!colors) return {};
	const out: TokenMap = {};
	if (colors.brand) {
		if (!HEX.test(colors.brand))
			throw new Error(
				`[codeatlasdev/ui] preset "${src.id}": colors.${scheme}.brand must be #rrggbb`
			);
		const { l, c, h } = hexToOklch(colors.brand);
		// The pinned brand anchors the ramp of ITS scheme: the light side takes it as `brand-main`; the
		// generator's dark main is the light anchor + DARK_BRAND_LIFT, so the dark side is generated from
		// the anchor minus that lift and lands on the pinned colour, with text and fill solved against
		// the dark surfaces (a light-scheme ramp in dark leaves the text at ~2:1 on a near-black page).
		const anchor = scheme === "dark" ? Math.max(0, l - DARK_BRAND_LIFT) : l;
		const g = presetVars(generatePreset(h, c, anchor))[scheme];
		for (const [k, v] of Object.entries(g) as [keyof TokenMap, string][])
			if (k.startsWith("--ca-brand-") || k.startsWith("--ca-glow-")) out[k] = v;
		if (scheme === "light") out["--ca-chart-brand"] = colors.brand;
	}
	for (const [role, token] of Object.entries(ROLE_TOKENS) as [
		keyof typeof ROLE_TOKENS,
		keyof TokenMap,
	][]) {
		const raw = colors[role];
		if (raw === undefined || raw === "") continue;
		out[token] = roleColor(src.id, `colors.${scheme}.${role}`, raw);
	}
	return out;
}

/**
 * Neutral tokens for `prefers-contrast: more`, tinted with the preset hue like the
 * base set. Text L is picked so text-secondary/hint reach >= 7:1 (WCAG AAA) on the
 * darkest light surface (L .930) and the lightest dark surface (L .235) at any hue;
 * outlines are opaque enough to clear 3:1 (strong >= 7:1) against those surfaces.
 * tests/theme-script.test.ts measures both.
 */
function contrastTokens(src: BuiltinPresetSource | PresetDefinition, scheme: "light" | "dark") {
	const h = "hue" in src ? src.hue : hexToOklch(src.color).h;
	return scheme === "light"
		? {
				"--ca-text-secondary": `oklch(0.340 0.010 ${h})`,
				"--ca-text-hint": `oklch(0.340 0.010 ${h})`,
				"--ca-outline-subtle": `oklch(0.200 0.010 ${h} / 0.60)`,
				"--ca-outline-default": `oklch(0.200 0.010 ${h} / 0.70)`,
				"--ca-outline-strong": `oklch(0.200 0.010 ${h} / 0.85)`,
				"--ca-outline-control": `oklch(0.200 0.010 ${h} / 0.85)`,
				"--ca-text-disabled": `oklch(0.420 0.010 ${h})`,
			}
		: {
				"--ca-text-secondary": `oklch(0.820 0.007 ${h})`,
				"--ca-text-hint": `oklch(0.820 0.007 ${h})`,
				"--ca-outline-subtle": "oklch(1 0 0 / 0.45)",
				"--ca-outline-default": "oklch(1 0 0 / 0.60)",
				"--ca-outline-strong": "oklch(1 0 0 / 0.75)",
				"--ca-outline-control": "oklch(1 0 0 / 0.75)",
				"--ca-text-disabled": `oklch(0.700 0.008 ${h})`,
			};
}

/** Neutral glass edge and shadow: identical in all built-in presets (per scheme), no `SchemeColors` role. */
const SHARED_NEUTRALS = ["--ca-glass-border", "--ca-glass-shadow"];

/**
 * CSS for one preset. A preset applies on `<html>` or on any element (`data-preset`
 * islands), and `[data-theme-scope="light"|"dark"]` re-applies a scheme inside it.
 * Covered contexts, nearest wins:
 * - `html.dark` around a preset island → dark;
 * - scope on the same element as the preset, or a scope inside the preset;
 * - a preset island inside a scope island;
 * - a scope inside a preset island nested in another preset (the page or an outer island).
 * Selectors cannot express proximity, so three or more alternating scope levels
 * around one preset, or one preset at two nesting levels with another one between them,
 * are not supported.
 * - root: also the default (amber) tokens for `:root`, `.dark` and bare scopes.
 * - brand: emitted unlayered by themeHead, so it wins over the layered built-ins.
 */
export function presetCSS(
	src: BuiltinPresetSource | PresetDefinition,
	kind: "root" | "builtin" | "brand",
	docs?: Record<string, string>
): string {
	const { light, dark } = presetTokens(src);
	// A built-in file leaves out what no preset role can set and what is the same in all eight
	// presets: `:root` / `.dark` (amber's blocks, same layer, earlier) already carry them for the
	// scheme, and inheritance gives every `[data-preset]` element the nearest scheme's value. Brand
	// presets are unlayered and keep every token.
	if (kind === "builtin")
		for (const k of SHARED_NEUTRALS) {
			delete light[k];
			delete dark[k];
		}
	const P = `[data-preset="${src.id}"]`;
	const L = '[data-theme-scope="light"]';
	const D = '[data-theme-scope="dark"]';
	// A scope inside this preset re-applies it, unless the scope carries its own preset or sits
	// inside a nearer island of another preset (that preset wins; brand rules are unlayered and
	// would beat a built-in one, and between built-ins file order would decide).
	const inside = (scope: string) =>
		`${P} ${scope}:not([data-preset],${P} [data-preset]:not(${P}) *)`;
	const lightSel = [
		...(kind === "root" ? [":root", L] : []),
		P,
		inside(L),
		// Doubled attributes: beat `.dark ${P}` (0,2,0) when the light scope is closer.
		`${P}${L}${L}`,
		`${L}${L} ${P}`,
	];
	const darkSel = [
		...(kind === "root" ? [".dark", D] : []),
		`.dark${P}`,
		`.dark ${P}`,
		inside(D),
		`${P}${D}${D}`,
		`${D} ${P}`,
	];
	// prefers-contrast: more — same selectors, after the base blocks, so it wins at equal specificity.
	const more = `@media (prefers-contrast: more) {\n${cssBlock(lightSel.join(",\n"), contrastTokens(src, "light"))}\n${cssBlock(darkSel.join(",\n"), contrastTokens(src, "dark"))}\n}`;
	const input = !("hue" in src) ? src.sizes?.inputFontSize : undefined;
	if (input) {
		light["--ca-input-font-size"] = input;
		dark["--ca-input-font-size"] = input;
	}
	// tokens.css raises the field font to >= 16px on touch and below 900px (iOS zoom); a preset value
	// must keep that floor, so the same selectors restate it in the same media query, after the base.
	const coarse = input
		? `\n@media (pointer: coarse), (max-width: 899.98px) {\n${cssBlock([...lightSel, ...darkSel].join(",\n"), { "--ca-input-font-size": `max(16px, ${input})` })}\n}`
		: "";
	return `${cssBlock(lightSel.join(",\n"), light, docs)}\n${cssBlock(darkSel.join(",\n"), dark)}\n${more}${coarse}`;
}

/** Resolve a partial definition: fills defaults, validates ids, precomputes theme-color hexes. */
export function defineTheme(def: Partial<ThemeDefinition> = {}): ResolvedTheme {
	const presets = def.presets ?? [];
	for (const p of presets) {
		if (BUILTIN_IDS.includes(p.id))
			throw new Error(`[codeatlasdev/ui] preset "${p.id}" clashes with a built-in preset`);
		if (!HEX.test(p.color))
			throw new Error(`[codeatlasdev/ui] preset "${p.id}": color must be #rrggbb`);
		const size = p.sizes?.inputFontSize;
		if (size !== undefined && !CSS_LENGTH.test(size))
			throw new Error(
				`[codeatlasdev/ui] preset "${p.id}": sizes.inputFontSize must be a CSS length like "0.875rem" or "14px"`
			);
	}
	checkAliases(def.aliases ?? {});
	if (def.glass) checkGlass(def.glass);
	for (const scheme of ["light", "dark"] as const)
		if (def.canvas && !HEX.test(def.canvas[scheme]))
			throw new Error(
				`[codeatlasdev/ui] canvas.${scheme} must be #rrggbb, got "${def.canvas[scheme]}"`
			);
	const contrast = def.contrast ?? "warn";
	if (contrast !== "warn" && contrast !== "error")
		throw new Error(
			`[codeatlasdev/ui] contrast must be "warn" or "error", got ${JSON.stringify(contrast)}`
		);
	const known = [...BUILTIN_IDS, ...presets.map((p) => p.id)];
	const defaultPreset = def.defaultPreset ?? "amber";
	if (!known.includes(defaultPreset))
		throw new Error(`[codeatlasdev/ui] defaultPreset "${defaultPreset}" is not a known preset`);
	const themeColor: ResolvedTheme["themeColor"] = {};
	for (const src of [...BUILTIN_PRESETS, ...presets]) {
		const { light, dark } = presetTokens(src);
		// Role colors may already be hex (SchemeColors.background); generated ones are oklch().
		const hex = (c: string) => (HEX.test(c) ? c : oklchToHex(c));
		themeColor[src.id] = def.canvas ?? {
			light: hex(light["--ca-surface-base"]),
			dark: hex(dark["--ca-surface-base"]),
		};
	}
	return {
		presets,
		defaultPreset,
		defaultScheme: def.defaultScheme ?? "dark",
		defaultStyle: def.defaultStyle ?? "solid",
		fonts: def.fonts ?? {},
		radius: def.radius ?? DEFAULT_RADIUS,
		controlRadius: def.controlRadius ?? "md",
		density: def.density ?? "comfortable",
		border: def.border ?? {},
		type: def.type ?? {},
		typography: {
			...def.typography,
			weights: { heading: DEFAULT_HEADING_WEIGHT, ...def.typography?.weights },
		},
		elevation: def.elevation ?? "soft",
		motion: def.motion ?? {},
		iconStroke: def.iconStroke ?? DEFAULT_ICON_STROKE,
		noise: def.noise ?? 0,
		paper: def.paper ?? "plain",
		...(def.glass && { glass: def.glass }),
		performance: def.performance,
		components: def.components ?? {},
		aliases: def.aliases ?? {},
		overrides: def.overrides ?? {},
		contrast,
		...(def.canvas && { canvas: def.canvas }),
		known,
		themeColor,
	};
}

const quote = (family: string) => `"${family.replace(/["\\]/g, "")}"`;

/** `font-family` value for a font spec: plain strings pass through, descriptors get a fallback chain. */
function fontStack(f: FontSpec): string {
	if (typeof f === "string") return f;
	const parts = [quote(f.family)];
	if (f.fallback && f.fallbackMetrics) parts.push(quote(`${f.family} Fallback`));
	parts.push(f.generic ?? "sans-serif");
	return parts.join(", ");
}

/** `@font-face` rules for a descriptor: the web font, plus the metric-matched fallback when configured. */
function fontFaceCSS(f: FontDescriptor): string {
	const weight = f.weight ?? 400;
	const rules = [
		cssBlock("@font-face", {
			"font-family": quote(f.family),
			src: `url("${f.src.replace(/["\\\n]/g, "")}") format("woff2")`,
			"font-weight": String(weight),
			"font-style": f.style ?? "normal",
			"font-display": f.display ?? "swap",
		}),
	];
	if (f.fallback && f.fallbackMetrics) {
		const m = f.fallbackMetrics;
		const face: Record<string, string> = {
			"font-family": quote(`${f.family} Fallback`),
			src: `local(${quote(f.fallback)})`,
			"font-weight": String(weight),
			"font-style": f.style ?? "normal",
		};
		if (m.sizeAdjust !== undefined)
			face["size-adjust"] =
				typeof m.sizeAdjust === "number" ? `${+(m.sizeAdjust * 100).toFixed(2)}%` : m.sizeAdjust;
		if (m.ascent) face["ascent-override"] = m.ascent;
		if (m.descent) face["descent-override"] = m.descent;
		if (m.lineGap) face["line-gap-override"] = m.lineGap;
		rules.push(cssBlock("@font-face", face));
	}
	return rules.join("\n");
}

/**
 * Resolved `--ca-*` token maps of the theme's default preset, light and dark, as the stylesheet
 * declares them. For tools that need literal colors outside CSS (favicons, social cards).
 */
export function defaultPresetTokens(t: ResolvedTheme): { light: TokenMap; dark: TokenMap } {
	const src = [...BUILTIN_PRESETS, ...t.presets].find((p) => p.id === t.defaultPreset);
	if (!src)
		throw new Error(`[codeatlasdev/ui] defaultPreset "${t.defaultPreset}" is not a known preset`);
	return presetTokens(src);
}

/** `<link rel="preload" as="font">` tags for every descriptor with `preload: true` (deduplicated by URL). */
export function fontPreloads(t: Pick<ResolvedTheme, "fonts">): string {
	const urls = new Set<string>();
	for (const f of Object.values(t.fonts))
		if (typeof f === "object" && f.preload) urls.add(f.src.replace(/["<>\\]/g, ""));
	return [...urls]
		.map((u) => `<link rel="preload" as="font" type="font/woff2" href="${u}" crossorigin>`)
		.join("");
}

const DENSITY: Record<Exclude<Density, number>, number> = {
	compact: 0.75,
	comfortable: 1,
	airy: 1.25,
	auto: 1,
};

/** What `density: "auto"` changes under a fine pointer: one desktop step, every axis together. */
const FINE_POINTER_DENSITY: Record<string, string> = {
	"--ca-density": "0.75",
	"--ca-control-height": "32px",
	"--ca-control-height-sm": "26px",
	"--ca-control-height-lg": "38px",
	"--ca-font-size-body1": "calc(0.875rem * var(--ca-font-scale))",
};

const PAPER_INK = "var(--ca-outline-subtle)";
const PAPER: Record<Exclude<Paper, "mesh">, string> = {
	plain: "none",
	grid: `linear-gradient(${PAPER_INK} 1px, transparent 1px) 0 0 / 100% 28px, linear-gradient(90deg, ${PAPER_INK} 1px, transparent 1px) 0 0 / 28px 100%`,
	dots: `radial-gradient(${PAPER_INK} 1.2px, transparent 1.4px) 0 0 / 20px 20px`,
	lines: `linear-gradient(${PAPER_INK} 1px, transparent 1px) 0 0 / 100% 28px`,
};

const EASING: Record<NonNullable<MotionOptions["easing"]>, string> = {
	standard: "cubic-bezier(0.4, 0, 0.2, 1)",
	emphasized: "cubic-bezier(0.2, 0, 0, 1)",
	spring: "cubic-bezier(0.175, 0.885, 0.32, 1.275)",
	linear: "linear",
	steps: "steps(4, end)",
};

/** Shadow tokens for an elevation model (soft is the stylesheet default, so it emits nothing). */
function elevationTokens(model: ElevationModel): Record<string, string> {
	if (model === "soft") return {};
	const steps = { xs: 1, sm: 2, md: 3, lg: 4, xl: 6 } as const;
	const shadow = (n: number) =>
		model === "none"
			? "none"
			: model === "hard"
				? `${n * 2}px ${n * 2}px 0 0 var(--ca-border-color)`
				: `0 0 ${n * 6}px color-mix(in oklab, var(--ca-brand-main) ${10 + n * 4}%, transparent)`;
	const out: Record<string, string> = {};
	for (const [k, n] of Object.entries(steps)) out[`--ca-shadow-${k}`] = shadow(n);
	const mat = { "ultra-thin": 1, thin: 2, regular: 3, thick: 4, chrome: 1 } as const;
	for (const [k, n] of Object.entries(mat))
		out[`--ca-mat-${k}-shadow`] = model === "none" ? "0 0 #0000" : shadow(n);
	return out;
}

/** Role parts whose token already existed: the role override writes it, so components that read it follow. */
const LEGACY: Record<string, string> = {
	"body-size": "--ca-font-size-body1",
	"label-size": "--ca-font-size-label",
	"caption-size": "--ca-font-size-caption",
	"label-tracking": "--ca-label-tracking",
};

/** Allowed shape of each type part: a length/keyword with no declaration separators, a number, or a weight. */
const TYPE_PART: Record<keyof TypeRoleSpec, (v: unknown) => boolean> = {
	size: (v) => typeof v === "string" && /^[\w.%+\-() ,/*]+$/.test(v),
	tracking: (v) => typeof v === "string" && /^[\w.%+\-() ,/*]+$/.test(v),
	leading: (v) =>
		typeof v === "number" ? v > 0 : typeof v === "string" && /^[\w.%+\-() ,/*]+$/.test(v),
	weight: (v) => typeof v === "number" && v >= 1 && v <= 1000,
};

/** Validate `ThemeOptions.type`: known roles, parts that cannot break out of a declaration. */
function typeScale(type: TypeScale | undefined): TypeScale {
	for (const [role, spec] of Object.entries(type ?? {}))
		for (const [part, value] of [["", role], ...Object.entries(spec ?? {})] as [
			string,
			unknown,
		][]) {
			const ok = part
				? TYPE_PART[part as keyof TypeRoleSpec]?.(value)
				: (TYPE_ROLES as readonly string[]).includes(role);
			if (!ok)
				throw new Error(
					`[codeatlasdev/ui] type.${role}${part && `.${part}`}: invalid ${part ? `value ${JSON.stringify(value)}` : `role, expected ${TYPE_ROLES.join(", ")}`}`
				);
		}
	return type ?? {};
}

/** Design knobs → root custom properties. Only values that differ from the stylesheet defaults. */
export function designTokens(
	t: Pick<
		ResolvedTheme,
		| "radius"
		| "controlRadius"
		| "density"
		| "border"
		| "typography"
		| "type"
		| "elevation"
		| "motion"
		| "iconStroke"
		| "noise"
		| "paper"
		| "defaultStyle"
	>
): Record<string, string> {
	const root: Record<string, string> = {};
	if (t.radius !== DEFAULT_RADIUS) root["--ca-radius-scale"] = String(t.radius);
	if (t.controlRadius !== "md") root["--ca-radius-control"] = `var(--ca-radius-${t.controlRadius})`;
	const density = typeof t.density === "number" ? t.density : DENSITY[t.density];
	if (density !== 1) root["--ca-density"] = String(density);
	if (t.border.width !== undefined) root["--ca-border-width"] = `${t.border.width}px`;
	if (t.border.strong !== undefined) root["--ca-border-width-strong"] = `${t.border.strong}px`;
	const ty = t.typography;
	if (ty.scale !== undefined && ty.scale !== 1) root["--ca-font-scale"] = String(ty.scale);
	for (const [k, v] of Object.entries(ty.weights ?? {}))
		if (k !== "heading" || v !== DEFAULT_HEADING_WEIGHT) root[`--ca-font-weight-${k}`] = String(v);
	if (ty.headingTracking) root["--ca-heading-tracking"] = ty.headingTracking;
	if (ty.headingCase) root["--ca-heading-case"] = ty.headingCase;
	if (ty.displayTracking) root["--ca-display-tracking"] = ty.displayTracking;
	if (ty.displayLeading !== undefined) root["--ca-display-leading"] = String(ty.displayLeading);
	for (const n of [1, 2, 3] as const)
		if (ty.displaySizes?.[n]) root[`--ca-font-size-display-${n}`] = ty.displaySizes[n];
	if (ty.labelTracking) root["--ca-label-tracking"] = ty.labelTracking;
	if (ty.labelCase) root["--ca-label-case"] = ty.labelCase;
	if (ty.lineHeight !== undefined) {
		root["--ca-line-height-body"] = String(ty.lineHeight);
		root["--ca-line-height-prose"] = String(ty.lineHeight);
	}
	if (ty.measure) root["--ca-measure"] = ty.measure;
	for (const [role, spec] of Object.entries(typeScale(t.type)) as [TypeRole, TypeRoleSpec][])
		for (const part of ["size", "leading", "tracking", "weight"] as const)
			if (spec[part] !== undefined) {
				root[LEGACY[`${role}-${part}`] ?? `--ca-text-${role}-${part}`] = String(spec[part]);
			}
	Object.assign(root, elevationTokens(t.elevation));
	if (t.motion.scale !== undefined && t.motion.scale !== 1)
		root["--ca-motion-scale"] = String(t.motion.scale);
	if (t.motion.enter === "none") root["--ca-enter-scale"] = "0";
	if (t.motion.easing && t.motion.easing !== "standard")
		root["--ca-ease-standard"] = EASING[t.motion.easing];
	if (t.iconStroke !== DEFAULT_ICON_STROKE) root["--ca-icon-stroke"] = String(t.iconStroke);
	if (t.noise) root["--ca-noise-opacity"] = String(Math.min(0.12, Math.max(0, t.noise)));
	// `mesh` leaves the page to the material (base.css); `plain` only needs saying where the material draws one.
	if (t.paper !== "mesh" && (t.paper !== "plain" || MESH_STYLES.includes(t.defaultStyle)))
		root["--ca-page-mesh"] = PAPER[t.paper];
	return root;
}

/**
 * The stylesheet default (`tokens.css`) of every knob `designTokens` can write, so a scoped preview
 * can reset what an outer theme set before it applies its own edits: `designTokens` leaves a value
 * out when it equals the default, which lets the page's theme cascade into an island. Values here
 * are exactly the declarations of `tokens.css`; `tests/theme-defaults.test.ts` keeps them in step.
 */
export function designDefaults(): Record<string, string> {
	return {
		"--ca-radius-scale": String(DEFAULT_RADIUS),
		"--ca-radius-control": "var(--ca-radius-md)",
		"--ca-density": "1",
		"--ca-border-width": "1px",
		"--ca-border-width-strong": "2px",
		"--ca-font-sans": "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
		"--ca-font-mono":
			'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace',
		"--ca-font-display": "var(--ca-font-sans)",
		"--ca-font-scale": "1",
		"--ca-font-weight-regular": "400",
		"--ca-font-weight-medium": "500",
		"--ca-font-weight-semibold": "600",
		"--ca-font-weight-bold": "700",
		"--ca-font-weight-heading": String(DEFAULT_HEADING_WEIGHT),
		"--ca-heading-tracking": "-0.02em",
		"--ca-heading-case": "none",
		"--ca-display-tracking": "var(--ca-heading-tracking)",
		"--ca-display-leading": "1.05",
		"--ca-label-tracking": "0.01em",
		"--ca-label-case": "none",
		"--ca-line-height-body": "1.55",
		"--ca-line-height-prose": "1.6",
		"--ca-measure": "52ch",
		"--ca-motion-scale": "1",
		"--ca-enter-scale": "1",
		"--ca-ease-standard": EASING.standard,
		"--ca-icon-stroke": String(DEFAULT_ICON_STROKE),
		"--ca-noise-opacity": "0",
	};
}

/**
 * Compile a resolved theme to CSS: brand presets, @font-face rules, design knobs and raw
 * overrides. Deterministic: same theme → same string. Empty when every value is a default.
 * Preload links for descriptor fonts come from `fontPreloads`.
 */
export function themeCSS(t: ResolvedTheme): string {
	const out = t.presets.map((p) => presetCSS(p, "brand"));
	const root: Record<string, string> = {};
	for (const f of [t.fonts.body, t.fonts.mono, t.fonts.display])
		if (typeof f === "object") out.push(fontFaceCSS(f));
	if (t.fonts.body) root["--ca-font-sans"] = fontStack(t.fonts.body);
	if (t.fonts.mono) root["--ca-font-mono"] = fontStack(t.fonts.mono);
	if (t.fonts.display) root["--ca-font-display"] = fontStack(t.fonts.display);
	Object.assign(root, designTokens(t), componentTokens(t.components));
	if (Object.keys(t.aliases).length) out.push(cssBlock(ALIAS_SELECTOR, t.aliases));
	const glass = t.glass && glassCSS(t.glass);
	if (glass) out.push(glass);
	Object.assign(root, withSemanticContrast(t.overrides.light));
	if (t.canvas) root["--ca-canvas"] = t.canvas.light;
	if (Object.keys(root).length) out.push(cssBlock(':root,\n[data-theme-scope="light"]', root));
	if (t.density === "auto")
		out.push(`@media (pointer: fine) {\n${cssBlock(":root", FINE_POINTER_DENSITY)}\n}`);
	const dark = { ...(t.canvas && { "--ca-canvas": t.canvas.dark }), ...t.overrides.dark };
	if (Object.keys(dark).length)
		out.push(cssBlock(':root.dark,\n:root [data-theme-scope="dark"]', withSemanticContrast(dark)));
	return out.join("\n");
}
