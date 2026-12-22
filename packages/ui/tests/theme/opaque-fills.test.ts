import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { BUILTIN_PRESETS } from "../../src/lib/theme/builtins.ts";
import { presetCSS } from "../../src/lib/theme/define.ts";
import { evalColor } from "../../src/lib/utils/css-color-mix.ts";

// #2247: a preset sets the glass fills on the same element as the style, translucent, and a brand preset is unlayered, so
// it out-ranks the stylesheet: a style with no blur kept "no blur" and lost "opaque", and the page showed through the bar.
const materials = readFileSync(
	new URL("../../src/lib/styles/materials.css", import.meta.url),
	"utf8"
).replace(/\/\*[\s\S]*?\*\//g, "");
const decls = (body: string) =>
	Object.fromEntries([...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

/** Custom properties materials.css sets on `<html data-style={style}>` that a preset's fills read, or on a page with no style. */
const styleVars = (style: string | null) => {
	const own = style ? `[data-style="${style}"]` : ":root:not([data-style])";
	return Object.assign(
		{},
		...[...materials.matchAll(/([^{}@]+)\{([^{}]*)\}/g)]
			.filter((r) => r[1].split(",").some((s) => s.trim() === own))
			.map((r) => decls(r[2]))
	) as Record<string, string>;
};

const FILLS = ["", "-ultra-thin", "-thin", "-thick", "-chrome"].map((t) => `--ca-glass-tint${t}`);

/** The alpha of a fill as the page computes it when the preset's rule wins. */
function alpha(css: string, scheme: "light" | "dark", fill: string, style: string | null): number {
	const blocks = [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((r) => decls(r[2]));
	const block = blocks.filter((d) => d["color-scheme"] === scheme)[0];
	const vars = { ...styleVars(style), ...block };
	let value = vars[fill];
	for (let i = 0; i < 9 && value.includes("var("); i++)
		value = value.replace(/var\((--[\w-]+)(?:,\s*([^()]+))?\)/g, (_, k, d) => vars[k] ?? d ?? "");
	return evalColor(value)?.alpha ?? Number.NaN;
}

const PRESETS = [
	...BUILTIN_PRESETS.map((p) => ({ id: p.id, css: presetCSS(p, "builtin") })),
	{ id: "brand", css: presetCSS({ id: "acme", color: "#0f766e" }, "brand") },
];

describe("a preset's glass fills follow the surface style (#2247)", () => {
	for (const { id, css } of PRESETS)
		it(`${id}: opaque without blur, translucent with it`, () => {
			for (const scheme of ["light", "dark"] as const)
				for (const fill of [...FILLS, "--ca-glass-bg"]) {
					for (const style of [null, "solid", "flat", "outlined", "neumorphic", "clay", "tonal"])
						expect(alpha(css, scheme, fill, style), `${scheme} ${fill} ${style}`).toBe(1);
					for (const style of ["glass", "frosted", "chrome"])
						expect(alpha(css, scheme, fill, style), `${scheme} ${fill} ${style}`).toBeLessThan(1);
				}
		});
});
