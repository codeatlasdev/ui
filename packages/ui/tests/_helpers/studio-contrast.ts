// Contrast of a Theme Studio state, measured the way the browser resolves it: the shipped stylesheet tokens, then
// the preset the engine compiles for the state, over every pair of `CONTRAST_PAIRS` that has a floor.
import { readFileSync } from "node:fs";
import type { StudioState } from "../../../../site/src/components/theme/studio-state.js";
import { toThemeOptions } from "../../../../site/src/components/theme/studio-state.js";
import { CONTRAST_PAIRS, SURFACE_TOKENS, SURFACES } from "../../src/lib/theme/contrast-pairs.js";
import { type PresetDefinition, presetTokens } from "../../src/lib/theme/define.js";
import { wcagRatio } from "../../src/lib/utils/color-space.js";
import { compositeOver, evalColor } from "../../src/lib/utils/css-color-mix.js";

type Tokens = Record<string, string>;

const read = (p: string) =>
	readFileSync(new URL(`../../src/lib/styles/${p}`, import.meta.url), "utf8").replace(
		/\/\*[\s\S]*?\*\//g,
		""
	);

/** Declarations of every rule that lists exactly `selector`; the first one wins. */
function decls(css: string, selector: string): Tokens {
	const out: Tokens = {};
	for (const rule of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
		if (!(rule[1] as string).split(",").some((s) => s.trim() === selector)) continue;
		for (const d of (rule[2] as string).matchAll(/(--ca-[\w-]+):\s*([^;]+);/g))
			out[d[1] as string] ??= (d[2] as string).trim();
	}
	return out;
}

const tokensCss = read("tokens.css");
const root = { ...decls(read("materials.css"), ":root"), ...decls(tokensCss, ":root") };
const statics = { light: root, dark: { ...root, ...decls(tokensCss, ".dark") } };

/** Replace every `var(--x, fallback)` with what the browser would read. */
function substitute(tokens: Tokens, value: string, depth = 0): string {
	const at = value.indexOf("var(");
	if (at < 0 || depth > 12) return value;
	let open = 0;
	let end = at + 3;
	for (; end < value.length; end++) {
		if (value[end] === "(") open++;
		else if (value[end] === ")" && --open === 0) break;
	}
	const inner = value.slice(at + 4, end);
	const comma = inner.indexOf(",");
	const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
	const found = tokens[name];
	const next =
		found && found !== "initial" ? found : comma < 0 ? "" : inner.slice(comma + 1).trim();
	return substitute(tokens, value.slice(0, at) + next + value.slice(end + 1), depth + 1);
}

/** A colour parses the same every time, and thousands of themes share most of theirs. */
const parsed = new Map<string, ReturnType<typeof evalColor>>();
const read1 = (css: string) => {
	let color = parsed.get(css);
	if (color === undefined) parsed.set(css, (color = evalColor(css)));
	return color;
};

/** Pairs of `state` under their floor, as readable lines. Empty when it passes. */
export function contrastFailures(state: StudioState): string[] {
	const preset = toThemeOptions(state).presets?.[0] as PresetDefinition;
	const compiled = presetTokens(preset);
	const out: string[] = [];
	for (const scheme of ["light", "dark"] as const) {
		const tokens: Tokens = { ...statics[scheme], ...(compiled[scheme] as Tokens) };
		const color = (expression: string | undefined) =>
			expression ? read1(substitute(tokens, expression)) : null;
		const surfaces = SURFACE_TOKENS.map((s) => color(tokens[s])).filter((c) => c !== null);
		for (const pair of CONTRAST_PAIRS) {
			if (!pair.min) continue;
			const fg = color(tokens[pair.fg] ?? pair.fgOr);
			const bg = pair.on === SURFACES ? null : color(tokens[pair.on] ?? pair.onOr);
			if (!fg || (pair.on !== SURFACES && !bg)) {
				out.push(`${scheme} ${pair.fg} on ${pair.on}: cannot be resolved`);
				continue;
			}
			let worst = Number.POSITIVE_INFINITY;
			for (const surface of surfaces) {
				const under = compositeOver(surface, [1, 1, 1]);
				const back = bg ? compositeOver(bg, under) : under;
				worst = Math.min(worst, wcagRatio(compositeOver(fg, back), back));
			}
			if (worst < pair.min)
				out.push(`${scheme} ${pair.fg} on ${pair.on}: ${worst.toFixed(2)} < ${pair.min}`);
		}
	}
	return out;
}
