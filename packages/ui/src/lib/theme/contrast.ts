// ─── Build-time contrast findings for hand-set preset roles ──────────────────
// Used by caThemePlugin and caUI at build time, and by theme editors in the browser through the
// package barrel. The runtime entries (seo/pwa.ts) never import it, so the color evaluation stays
// out of the bundles that only need `defineTheme` for its defaults.

import type { ParsedColor } from "../utils/css-color.js";
import { compositeOver, evalColor } from "../utils/css-color-mix.js";
import { contrastRatio } from "../utils/palette-generator.js";
import { BUILTIN_PRESETS } from "./builtins.js";
import { missingAliases, presetTokens, type ResolvedTheme, ROLE_TOKENS } from "./define.js";

export interface PresetContrastIssue {
	preset: string;
	scheme: "light" | "dark";
	ratio: number;
	message: string;
	/** The role that fell short, when it is a hand-set text role (`brandContrast` issues leave it out). */
	role?: TextRole;
}

/** WCAG AA for normal text: the floor for a label on a brand fill. */
const AA = 4.5;

/** Label roles on a solid fill, measured as a pair at 4.5:1. `fallback`: the stylesheet fill when the preset sets only the label. */
const FILL_PAIRS = [
	{ fill: "brandFill", label: "brandContrast", use: "button", fallback: "" },
	{ fill: "errorFill", label: "errorContrast", use: "button", fallback: "oklch(0.52 0.200 22)" },
] as const;

/**
 * Muted background and on-muted text of a status (`--ca-semantic-<tone>-muted` / `-fg`), measured as a
 * pair at 4.5:1 over every surface after compositing alpha. The side a preset leaves unset is the
 * derivation the components use: tint = tone at 14%, text = tone 65% toward the primary text colour.
 */
const STATUS_PAIRS = [
	{ muted: "successMuted", fg: "successFg", tone: "--ca-semantic-success" },
	{ muted: "warningMuted", fg: "warningFg", tone: "--ca-semantic-warning" },
	{ muted: "infoMuted", fg: "infoFg", tone: "--ca-semantic-info" },
	{ muted: "errorMuted", fg: "errorFg", tone: "--ca-semantic-error" },
	{ muted: "neutralMuted", fg: "neutralFg", tone: "--ca-text-secondary" },
] as const;

/** Status tones of tokens.css per scheme: a preset that sets a muted/fg half is measured against the tone it derives the other half from. */
const STATUS_TONES = {
	light: {
		"--ca-semantic-success": "oklch(0.44 0.155 150)",
		"--ca-semantic-warning": "oklch(0.51 0.155 88)",
		"--ca-semantic-info": "oklch(0.47 0.140 235)",
		"--ca-semantic-error": "oklch(0.52 0.200 22)",
	},
	dark: {
		"--ca-semantic-success": "oklch(0.86 0.165 150)",
		"--ca-semantic-warning": "oklch(0.86 0.155 88)",
		"--ca-semantic-info": "oklch(0.74 0.145 235)",
		"--ca-semantic-error": "oklch(0.77 0.190 22)",
	},
} as const;

/** Roles the build measures on every surface after compositing alpha, with the WCAG floor of each: text 4.5:1, a control edge 3:1 (1.4.11). */
const MEASURED_ROLES = [
	{ role: "text", min: AA, use: "text" },
	{ role: "textSecondary", min: AA, use: "text" },
	{ role: "textHint", min: AA, use: "text" },
	{ role: "brandText", min: AA, use: "brand text" },
	{ role: "borderControl", min: 3, use: "a control edge" },
	{ role: "focusRing", min: 3, use: "a focus ring" },
] as const;
type TextRole = "text" | "textSecondary" | "textHint";

/** Fills text sits on: the text roles are measured over each of them, composited over each surface. */
const FILL_ROLES = ["hover", "selected"] as const;
const SURFACE_TOKENS = [
	"--ca-surface-sunken",
	"--ca-surface-base",
	"--ca-surface-raised",
	"--ca-surface-overlay",
] as const;

/** WCAG ratio between two opaque encoded-sRGB colors. */
function rgbRatio(a: [number, number, number], b: [number, number, number]): number {
	const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
	const lum = (c: [number, number, number]) =>
		0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
	const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
	return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/**
 * The pair each colour role is measured against, by token: what a theme that maps its own colours onto the kit
 * must satisfy (`tokens.json` carries it as `contrast`). Derived from the tables the build measures with.
 */
export function contrastFloors(): Record<string, string> {
	const surfaces = "any --ca-surface-* step";
	const out: Record<string, string> = {};
	for (const { role, min } of MEASURED_ROLES)
		out[ROLE_TOKENS[role]] = `${min}:1 on ${surfaces}, alpha composited`;
	for (const { fill, label } of FILL_PAIRS)
		out[ROLE_TOKENS[label]] = `${AA}:1 on ${ROLE_TOKENS[fill]}`;
	for (const { muted, fg } of STATUS_PAIRS)
		out[ROLE_TOKENS[fg]] = `${AA}:1 on ${ROLE_TOKENS[muted]}, over any surface`;
	for (const role of FILL_ROLES)
		out[ROLE_TOKENS[role]] = `--ca-text-primary ${AA}:1 on it, over any surface`;
	return out;
}

/** Text roles an overlay carries, and the pages behind it that are the worst case: a see-through fill is only as readable as the page under it. */
const OVERLAY_TEXT = ["text", "textSecondary", "textHint"] as const;
const WORST_PAGES: readonly ParsedColor["rgb"][] = [
	[0, 0, 0],
	[1, 1, 1],
];

/**
 * `glass.overlayFill` as a finding: the overlay's text (`text`, `textSecondary`, `textHint`) on that fill, composited
 * over a white and a black page, under 4.5:1. Measured on the default preset and every brand preset, in both schemes.
 */
function glassOverlayIssues(
	t: Pick<ResolvedTheme, "presets"> & Partial<Pick<ResolvedTheme, "glass" | "defaultPreset">>
): PresetContrastIssue[] {
	const alpha = t.glass?.overlayFill;
	if (alpha === undefined) return [];
	const first = BUILTIN_PRESETS.find((p) => p.id === (t.defaultPreset ?? "amber"));
	const issues: PresetContrastIssue[] = [];
	for (const p of [...(first ? [first] : []), ...t.presets]) {
		const tokens = presetTokens(p);
		for (const scheme of ["light", "dark"] as const) {
			const vars = tokens[scheme];
			const fill = evalColor(vars["--ca-surface-floating"] ?? vars["--ca-surface-overlay"] ?? "");
			if (!fill) continue;
			let worst = Number.POSITIVE_INFINITY;
			let weakest: (typeof OVERLAY_TEXT)[number] = "text";
			for (const page of WORST_PAGES) {
				const bg = compositeOver({ ...fill, alpha: fill.alpha * alpha }, page);
				for (const role of OVERLAY_TEXT) {
					const color = evalColor(vars[ROLE_TOKENS[role]] ?? "");
					if (!color) continue;
					const ratio = rgbRatio(compositeOver(color, bg), bg);
					if (ratio < worst) [worst, weakest] = [ratio, role];
				}
			}
			if (worst >= AA) continue;
			issues.push({
				preset: p.id,
				scheme,
				role: weakest,
				ratio: worst,
				message: `preset "${p.id}" (${scheme}): ${weakest} on glass.overlayFill ${alpha} is ${worst.toFixed(2)}:1 over a white or black page, under the 4.5:1 WCAG AA minimum for overlay text (${ROLE_TOKENS[weakest]} on the overlay fill). Raise overlayFill; 0.94 holds.`,
			});
		}
	}
	return issues;
}

/**
 * Hand-set roles of a brand preset that miss WCAG AA, as findings:
 * - `brandContrast` on `brandFill` under 4.5:1 (a role left unset is measured from the generated
 *   fill/contrast of that scheme, so a lone `brandContrast` is checked against the fill it will sit on);
 * - `text`, `textSecondary` or `textHint` under 4.5:1 on any of the four surfaces **after
 *   compositing their alpha** over that surface (a translucent role is only as readable as what is
 *   behind it). Surfaces a preset hand-sets are used as written; the rest are the generated ones.
 * Colors the build cannot evaluate (`var()`, other keywords) are skipped, never guessed.
 */
export function presetContrastIssues(
	t: Pick<ResolvedTheme, "presets"> & Partial<Pick<ResolvedTheme, "glass" | "defaultPreset">>
): PresetContrastIssue[] {
	const issues = glassOverlayIssues(t);
	for (const p of t.presets) {
		const tokens = presetTokens(p);
		for (const scheme of ["light", "dark"] as const) {
			const set = p.colors?.[scheme];
			const vars = tokens[scheme];
			for (const pair of FILL_PAIRS) {
				if (!set?.[pair.fill] && !set?.[pair.label]) continue;
				const fill = vars[ROLE_TOKENS[pair.fill]] ?? pair.fallback;
				const text = vars[ROLE_TOKENS[pair.label]];
				const ratio = fill && text ? contrastRatio(fill, text) : null;
				if (ratio !== null && ratio < AA)
					issues.push({
						preset: p.id,
						scheme,
						ratio,
						message: `preset "${p.id}" (${scheme}): ${pair.label} ${text} on ${pair.fill} ${fill} is ${ratio.toFixed(2)}:1, under the 4.5:1 WCAG AA minimum for ${pair.use} text. Pick a darker/lighter pair.`,
					});
			}
			if (!set) continue;
			const surfaces = SURFACE_TOKENS.map((s) => evalColor(vars[s] ?? ""))
				.filter((c): c is ParsedColor => c !== null)
				.map((c) => compositeOver(c, [1, 1, 1]));
			for (const pair of STATUS_PAIRS) {
				if (set[pair.muted] === undefined && set[pair.fg] === undefined) continue;
				const tone =
					vars[pair.tone] ??
					STATUS_TONES[scheme][pair.tone as keyof (typeof STATUS_TONES)["light"]] ??
					"";
				const primary = vars["--ca-text-primary"] ?? "";
				const muted = evalColor(
					vars[ROLE_TOKENS[pair.muted]] ?? `color-mix(in oklab, ${tone} 14%, transparent)`
				);
				const text = evalColor(
					vars[ROLE_TOKENS[pair.fg]] ?? `color-mix(in oklab, ${tone} 65%, ${primary})`
				);
				if (!muted || !text || surfaces.length === 0) continue;
				const worst = Math.min(
					...surfaces.map((s) => {
						const bg = compositeOver(muted, s);
						return rgbRatio(compositeOver(text, bg), bg);
					})
				);
				if (worst >= AA) continue;
				const role = set[pair.fg] === undefined ? pair.muted : pair.fg;
				issues.push({
					preset: p.id,
					scheme,
					ratio: worst,
					message: `preset "${p.id}" (${scheme}): ${role} text ${vars[ROLE_TOKENS[pair.fg]] ?? "(derived)"} on ${pair.muted} ${vars[ROLE_TOKENS[pair.muted]] ?? "(derived)"} is ${worst.toFixed(2)}:1 after compositing alpha, under the 4.5:1 WCAG AA minimum for status text. Pick a darker/lighter pair.`,
				});
			}
			for (const { role, min, use } of MEASURED_ROLES) {
				if (set[role] === undefined) continue;
				const color = evalColor(vars[ROLE_TOKENS[role]] ?? "");
				if (!color || surfaces.length === 0) continue;
				const worst = Math.min(...surfaces.map((s) => rgbRatio(compositeOver(color, s), s)));
				if (worst >= min) continue;
				issues.push({
					preset: p.id,
					scheme,
					...(role === "text" || role === "textSecondary" || role === "textHint" ? { role } : {}),
					ratio: worst,
					message: `preset "${p.id}" (${scheme}): ${role} ${vars[ROLE_TOKENS[role]]} is ${worst.toFixed(2)}:1 on its surface after compositing alpha, under the ${min}:1 WCAG minimum for ${use}. Raise its opacity or lighten/darken it.`,
				});
			}
			// A hover or selected fill sits between a surface and the text drawn on it.
			for (const role of FILL_ROLES) {
				if (set[role] === undefined) continue;
				const fill = evalColor(vars[ROLE_TOKENS[role]] ?? "");
				const text = evalColor(vars["--ca-text-primary"] ?? "");
				if (!fill || !text || surfaces.length === 0) continue;
				const worst = Math.min(
					...surfaces.map((s) => {
						const bg = compositeOver(fill, s);
						return rgbRatio(compositeOver(text, bg), bg);
					})
				);
				if (worst >= AA) continue;
				issues.push({
					preset: p.id,
					scheme,
					ratio: worst,
					message: `preset "${p.id}" (${scheme}): text on the ${role} fill ${vars[ROLE_TOKENS[role]]} is ${worst.toFixed(2)}:1 after compositing alpha, under the 4.5:1 WCAG AA minimum. Lower its opacity or pick a quieter color.`,
				});
			}
		}
	}
	return issues;
}

/**
 * Report `presetContrastIssues`, and the colour roles a partial `aliases` map leaves to the preset. Build tooling
 * (`caThemePlugin`, `caUI`) calls it with the app's theme: `contrast: "warn"` (default) prints once per finding,
 * `contrast: "error"` throws one error listing them all, so a build below AA fails.
 */
export function warnPresetContrast(
	t: Pick<ResolvedTheme, "presets" | "aliases" | "contrast"> &
		Partial<Pick<ResolvedTheme, "glass" | "defaultPreset">>,
	tool: string
): void {
	const issues = presetContrastIssues(t);
	if (t.contrast === "error" && issues.length)
		throw new Error(
			`[codeatlasdev/ui] ${tool}: ${issues.length} contrast pair${issues.length === 1 ? "" : "s"} under WCAG AA (theme option contrast: "error"):\n${issues.map((i) => `- ${i.message}`).join("\n")}`
		);
	for (const issue of issues) console.warn(`\n[codeatlasdev/ui] ${tool}: ${issue.message}\n`);
	const missing = missingAliases(t.aliases);
	if (missing.length)
		console.warn(
			`\n[codeatlasdev/ui] ${tool}: aliases maps some colour roles but leaves ${missing.length} to the preset (${missing.join(", ")}). Map them too, or the preset's colours show next to yours.\n`
		);
}
