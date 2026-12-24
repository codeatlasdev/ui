// What a theme is called and how it reads, in words. Pure and DOM-free.

import { BUILTIN_PRESETS } from "../../../../packages/ui/src/lib/theme/builtins";
import { toOklch } from "../../../../packages/ui/src/lib/utils/color";
import { directionOf } from "./generate";
import { LOOKS } from "./looks";
import type { ContrastFinding } from "./studio-output";
import { encodeState, FRESH_STATE, STUDIO_PRESET, type StudioState } from "./studio-state";

/** Upper hue (OKLCH degrees) of each colour word, in order. */
const HUES: [number, string][] = [
	[12, "Rose"],
	[35, "Red"],
	[62, "Orange"],
	[88, "Amber"],
	[112, "Yellow"],
	[135, "Lime"],
	[165, "Green"],
	[200, "Teal"],
	[235, "Sky"],
	[275, "Blue"],
	[305, "Violet"],
	[345, "Plum"],
	[360, "Rose"],
];

function colorWord(hex: string): string {
	const c = toOklch(hex);
	if (!c || c.c < 0.05) return "Slate";
	const hue = ((c.h % 360) + 360) % 360;
	return (HUES.find(([top]) => hue <= top) as [number, string])[1];
}

const shapeWord = (radius: number) =>
	radius === 0 ? "Sharp" : radius < 0.6 ? "Crisp" : radius < 1.1 ? "Soft" : "Round";

const lookIndex = (code: string) =>
	LOOKS.findIndex((l) => encodeState(l.state as StudioState) === code);

/** A look keeps its name (also after a share link), a designed theme its direction's; any other
 * theme is named from what you see. */
export function themeName(s: StudioState): string {
	const code = encodeState(s);
	if (code === encodeState(FRESH_STATE)) return "Starting theme";
	const look = LOOKS[lookIndex(code)];
	if (look) return look.label;
	const direction = directionOf(s);
	if (direction) return direction.name;
	const preset = s.preset !== STUDIO_PRESET && BUILTIN_PRESETS.find((p) => p.id === s.preset);
	return `${shapeWord(s.radius)} ${preset ? preset.label : colorWord(s.brand)}`;
}

/** When a designed theme fits, in one line. */
export const themeMood = (s: StudioState): string | undefined => directionOf(s)?.mood;

/** The look before or after the current one; from a theme that is no look, the first or the last. */
export function stepLook(s: StudioState, dir: 1 | -1): StudioState {
	const at = lookIndex(encodeState(s));
	const next =
		at < 0 ? (dir === 1 ? 0 : LOOKS.length - 1) : (at + dir + LOOKS.length) % LOOKS.length;
	return (LOOKS[next] as (typeof LOOKS)[number]).state as StudioState;
}

/** One sentence per pair that is too faint in the scheme on screen; none when all read well. */
export function contrastWords(findings: ContrastFinding[], scheme: "light" | "dark"): string[] {
	return findings
		.filter((f) => f.scheme === scheme && !f.pass)
		.map((f) => `${f.label} is hard to read: ${f.ratio.toFixed(1)}:1, it needs ${f.min}:1.`);
}
