import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { BUILTIN_PRESETS } from "../../src/lib/theme/builtins.ts";
import { CAT_TONES } from "../../src/lib/theme/cat-tones.ts";
import { presetTokens } from "../../src/lib/theme/define.ts";
import { type Rgb, wcagRatio } from "../../src/lib/utils/color-space.ts";
import { compositeOver, evalColor } from "../../src/lib/utils/css-color-mix.ts";

// #2237: the categorical colours are fixed while the surfaces come from the preset, so every pair is measured on every one.
const css = readFileSync(new URL("../../src/lib/styles/tokens.css", import.meta.url), "utf8");
const vars = (scheme: "light" | "dark") => {
	const at = css.indexOf(`[data-theme-scope="${scheme}"] {`);
	const block = css.slice(at, css.indexOf("\n}", at));
	return Object.fromEntries(
		[...block.matchAll(/(--ca-cat[\w-]*):\s*([^;]+);/g)].map((m) => [m[1], m[2]])
	);
};
const color = (v: string) => evalColor(v) ?? expect.unreachable(`no colour: ${v}`);
const SURFACES = ["sunken", "base", "raised", "overlay"].map((s) => `--ca-surface-${s}`);
const presets = [...BUILTIN_PRESETS, { id: "acme", color: "#0f766e" as const }];

describe("categorical palette (#2237)", () => {
	for (const scheme of ["light", "dark"] as const) {
		const cat = vars(scheme);
		for (const tone of CAT_TONES)
			it(`${tone} ${scheme} reads on every preset`, () => {
				const fill = color(cat[`--ca-${tone}`]);
				expect(wcagRatio(color(cat["--ca-cat-contrast"]).rgb, fill.rgb)).toBeGreaterThanOrEqual(
					4.5
				);
				for (const p of presets) {
					const t = presetTokens(p)[scheme] as Record<string, string>;
					const ink = `color-mix(in oklab, ${cat[`--ca-${tone}`]} ${cat["--ca-cat-ink"]}, ${t["--ca-text-primary"]})`;
					const text: Rgb = color(ink).rgb;
					for (const s of SURFACES) {
						const page = color(t[s]).rgb;
						const tint = compositeOver(
							{ rgb: fill.rgb, alpha: Number.parseFloat(cat["--ca-cat-tint"]) / 100 },
							page
						);
						expect(wcagRatio(text, page), `${p.id} ${s} text`).toBeGreaterThanOrEqual(4.5);
						expect(wcagRatio(text, tint), `${p.id} ${s} tint`).toBeGreaterThanOrEqual(4.5);
						expect(wcagRatio(fill.rgb, page), `${p.id} ${s} mark`).toBeGreaterThanOrEqual(3);
					}
				}
			});
	}
});
