// The neutrals a preset raises under `prefers-contrast: more`.
import { hexToOklch } from "../utils/palette-generator.js";
import type { BuiltinPresetSource } from "./builtins.js";
import type { PresetDefinition } from "./define.js";

/**
 * Neutral tokens for `prefers-contrast: more`, tinted with the preset hue like the
 * base set. Text L is picked so text-secondary/hint reach >= 7:1 (WCAG AAA) on the
 * darkest light surface (L .930) and the lightest dark surface (L .235) at any hue;
 * outlines are opaque enough to clear 3:1 (strong >= 7:1) against those surfaces.
 * tests/theme-script.test.ts measures both.
 */
export function contrastTokens(
	src: BuiltinPresetSource | PresetDefinition,
	scheme: "light" | "dark"
) {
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
