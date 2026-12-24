// The glass overlay check of `presetContrastIssues`: `glass.overlayFill` makes popovers see-through, so their text is
// measured over the worst pages behind them.
import { WCAG, wcagRatio } from "../utils/color-space.js";
import { compositeOver, evalColor } from "../utils/css-color-mix.js";
import type { ParsedColor } from "../utils/css-color.js";
import { BUILTIN_PRESETS } from "./builtins.js";
import type { PresetContrastIssue } from "./contrast.js";
import { presetTokens, type ResolvedTheme, ROLE_TOKENS } from "./define.js";

const AA = WCAG.AA;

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
export function glassOverlayIssues(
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
					const ratio = wcagRatio(compositeOver(color, bg), bg);
					if (ratio < worst) [worst, weakest] = [ratio, role];
				}
			}
			if (worst >= AA) continue;
			issues.push({
				preset: p.id,
				scheme,
				role: weakest,
				pair: `${p.id}/${scheme}/${weakest}`,
				ratio: worst,
				message: `preset "${p.id}" (${scheme}): ${weakest} on glass.overlayFill ${alpha} is ${worst.toFixed(2)}:1 over a white or black page, under the 4.5:1 WCAG AA minimum for overlay text (${ROLE_TOKENS[weakest]} on the overlay fill). Raise overlayFill; 0.94 holds.`,
			});
		}
	}
	return issues;
}
