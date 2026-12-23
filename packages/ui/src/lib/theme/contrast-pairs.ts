// ─── The colour pairs the kit guarantees ───────────────────────────────────────
// One registry of "this foreground on that background holds this ratio, in every preset and scheme".
// `tests/contrast.test.ts` measures every row against the shipped CSS of every built-in preset and a brand
// preset, light and dark, and fails when a public colour token is in no row (and not in `DECORATIVE_TOKENS`, decorative-tokens.ts).
// The docs table (accessibility.mdx) is generated from these rows (`bun packages/ui/scripts/contrast-table.ts`). Plain data: no import
// from the colour code, so a tool can read it without evaluating a colour.

/** Stands for each surface step a pair is measured over (`SURFACE_TOKENS`). */
export const SURFACES = "surfaces";

/** The surface steps text sits on. `floating` is only measured where a theme declares it (unset, popovers keep `overlay`). */
export const SURFACE_TOKENS = [
	"--ca-surface-sunken",
	"--ca-surface-base",
	"--ca-surface-raised",
	"--ca-surface-overlay",
	"--ca-surface-floating",
] as const;

export interface ContrastPair {
	/** The foreground token. A translucent one is composited over the background before measuring. */
	fg: string;
	/**
	 * The background token, or `SURFACES`. A translucent background (hover, selected, muted) is composited over
	 * every surface step, so the pair holds wherever the fill can land.
	 */
	on: string;
	/** What the components draw when a theme leaves `fg` undeclared: a CSS colour expression over `--ca-*` tokens. */
	fgOr?: string;
	/** What the components draw when a theme leaves `on` undeclared. */
	onOr?: string;
	/** WCAG 2.x ratio held by default: 4.5 for text, 3 for a control edge or indicator (1.4.11). Omitted: no floor outside `prefers-contrast: more`. */
	min?: number;
	/** The ratio under `prefers-contrast: more`, where the preset raises the token. */
	more?: number;
	/** What the pair draws, for the docs. */
	use: string;
}

const T = "--ca-text";
const TONES = ["success", "warning", "info", "error"] as const;

export const CONTRAST_PAIRS: readonly ContrastPair[] = [
	{ fg: `${T}-primary`, on: SURFACES, min: 4.5, use: "Body text" },
	{ fg: `${T}-secondary`, on: SURFACES, min: 4.5, more: 7, use: "Secondary text" },
	{ fg: `${T}-hint`, on: SURFACES, min: 4.5, more: 7, use: "Captions and helper text" },
	{ fg: `${T}-disabled`, on: SURFACES, min: 3, more: 3, use: "Label of a disabled control" },
	{
		fg: `${T}-disabled`,
		on: "--ca-action-disabled-bg",
		min: 3,
		use: "Disabled label on the disabled fill",
	},
	{
		fg: `${T}-primary`,
		on: "--ca-action-hover",
		min: 4.5,
		use: "Text on a hovered row or control",
	},
	{ fg: `${T}-primary`, on: "--ca-action-selected", min: 4.5, use: "Text on a selected row" },
	{ fg: "--ca-brand-text", on: SURFACES, min: 4.5, use: "Brand-coloured text" },
	{ fg: "--ca-brand-text", on: "--ca-action-hover", min: 4.5, use: "Brand text on a hovered row" },
	{
		fg: "--ca-brand-text",
		on: "--ca-action-selected",
		min: 4.5,
		use: "Brand text on a selected row",
	},
	{ fg: "--ca-brand-contrast", on: "--ca-brand-fill", min: 4.5, use: "Label on a brand fill" },
	{
		fg: "--ca-brand-contrast",
		on: "--ca-brand-fill-hover",
		min: 4.5,
		use: "Label on a hovered brand fill",
	},
	...TONES.map((tone): ContrastPair => ({
		fg: `--ca-semantic-${tone}-contrast`,
		on: `--ca-semantic-${tone}-fill`,
		onOr: `var(--ca-semantic-${tone})`,
		min: 4.5,
		use: `Label on a solid ${tone} fill`,
	})),
	{
		fg: "--ca-on-semantic",
		on: "--ca-semantic-error-fill",
		min: 4.5,
		use: "Label on the error fill",
	},
	...(["success", "warning", "info", "error", "neutral"] as const).map((tone): ContrastPair => {
		// The derivation Badge, Alert, Chip and StatusChip use when a preset sets neither half.
		const base = tone === "neutral" ? "var(--ca-text-secondary)" : `var(--ca-semantic-${tone})`;
		return {
			fg: `--ca-semantic-${tone}-fg`,
			on: `--ca-semantic-${tone}-muted`,
			fgOr: `color-mix(in oklab, ${base} 65%, var(--ca-text-primary))`,
			onOr: `color-mix(in oklab, ${base} 14%, transparent)`,
			min: 4.5,
			use: `Text on a muted ${tone} status`,
		};
	}),
	{
		fg: "--ca-vibrancy-label",
		on: SURFACES,
		min: 4.5,
		use: "Primary label on a vibrancy material",
	},
	{ fg: "--ca-tooltip-fg", on: "--ca-tooltip-bg", min: 4.5, use: "Tooltip text" },
	{ fg: "--ca-outline-control", on: SURFACES, min: 3, more: 3, use: "Edge of a field or control" },
	{ fg: "--ca-focus-ring", on: SURFACES, min: 3, use: "Focus ring" },
	{ fg: "--ca-focus-ring", on: "--ca-action-hover", min: 3, use: "Focus ring on a hovered fill" },
	{
		fg: "--ca-focus-ring-contrast",
		on: "--ca-focus-ring",
		min: 4.5,
		use: "Label of a list or menu item under the keyboard",
	},
	{
		fg: "--ca-focus-ring",
		on: "--ca-action-selected",
		min: 3,
		use: "Focus ring on a selected fill",
	},
	{
		fg: "--ca-state-indicator",
		on: SURFACES,
		min: 3,
		use: "Switch track, slider range, thumb edge",
	},
	{
		fg: "--ca-state-indicator",
		on: "--ca-action-hover",
		min: 3,
		use: "Selected marker on a hovered fill",
	},
	{
		fg: "--ca-state-indicator",
		on: "--ca-action-selected",
		min: 3,
		use: "Selected marker on a selected fill",
	},
	{ fg: "--ca-outline-subtle", on: SURFACES, more: 3, use: "Divider under increased contrast" },
	{ fg: "--ca-outline-default", on: SURFACES, more: 3, use: "Border under increased contrast" },
	{
		fg: "--ca-outline-strong",
		on: SURFACES,
		more: 7,
		use: "Strong border under increased contrast",
	},
	{
		fg: "--ca-edge-boundary",
		on: SURFACES,
		min: 3,
		more: 3,
		use: "Boundary of a control nothing else marks",
	},
	{ fg: "--ca-edge-separator", on: SURFACES, more: 3, use: "Separator under increased contrast" },
	{
		fg: "--ca-edge-surface",
		on: SURFACES,
		more: 3,
		use: "Card or layer outline under increased contrast",
	},
	{ fg: "--ca-edge-focus", on: SURFACES, min: 3, use: "Keyboard ring" },
	{
		fg: "--ca-edge-selected",
		on: SURFACES,
		min: 3,
		use: "Switch track, slider range, thumb edge (selected)",
	},
	{
		fg: "--ca-edge-selected",
		on: "--ca-action-hover",
		min: 3,
		use: "Selected marker on a hovered fill",
	},
	{
		fg: "--ca-edge-selected",
		on: "--ca-action-selected",
		min: 3,
		use: "Selected marker on a selected fill",
	},
	{ fg: "--ca-edge-error", on: SURFACES, min: 3, use: "Edge of a field in error" },
];

/** Every `--ca-*` token a row measures: as `fg`, `on`, or inside a fallback expression, and each surface step when a row is over `SURFACES`. */
export function pairedTokens(): Set<string> {
	const out = new Set<string>();
	for (const p of CONTRAST_PAIRS) {
		out.add(p.fg);
		out.add(p.on);
		for (const e of [p.fgOr, p.onOr])
			for (const m of e?.matchAll(/--ca-[\w-]+/g) ?? []) out.add(m[0]);
		if (p.on === SURFACES) for (const t of SURFACE_TOKENS) out.add(t);
	}
	return out;
}

/**
 * Muted background and on-muted text of a status (`--ca-semantic-<tone>-muted` / `-fg`), measured as a
 * pair at 4.5:1 over every surface after compositing alpha. The side a preset leaves unset is the
 * derivation the components use: tint = tone at 14%, text = tone 65% toward the primary text colour.
 */
export const STATUS_PAIRS = [
	{ muted: "successMuted", fg: "successFg", tone: "--ca-semantic-success" },
	{ muted: "warningMuted", fg: "warningFg", tone: "--ca-semantic-warning" },
	{ muted: "infoMuted", fg: "infoFg", tone: "--ca-semantic-info" },
	{ muted: "errorMuted", fg: "errorFg", tone: "--ca-semantic-error" },
	{ muted: "neutralMuted", fg: "neutralFg", tone: "--ca-text-secondary" },
] as const;
