// ─── Chart series colours of a preset (#2400): `colors.<scheme>.series` → `--ca-chart-1` to `--ca-chart-8` ──
import type { TokenMap } from "../utils/palette-generator.js";
import { type ColorValue, roleColor } from "./preset-tokens.js";

const SLOTS = 8;

export interface SeriesColors {
	/**
	 * Series colours of the charts in this scheme, in order, 8 at most (`--ca-chart-1` to `--ca-chart-8`). A slot
	 * left out keeps the built-in ramp. A chart still darkens or lightens one that reads under 3:1 on the card.
	 */
	series?: ColorValue[];
}

/** The ramp tokens of one scheme of `colors`; empty when neither scheme sets `series`. */
export function seriesTokens(
	id: string,
	scheme: "light" | "dark",
	colors: { light?: SeriesColors; dark?: SeriesColors }
): TokenMap {
	const own = colors[scheme]?.series ?? [];
	if (own.length > SLOTS)
		throw new Error(
			`[codeatlasdev/ui] preset "${id}": colors.${scheme}.series takes at most ${SLOTS} colours`
		);
	const used = Math.max(colors.light?.series?.length ?? 0, colors.dark?.series?.length ?? 0);
	const out: TokenMap = {};
	// `initial` is "not set": without it the other scheme's colour would stay through the cascade.
	for (let i = 0; i < used; i++)
		out[`--ca-chart-${i + 1}`] =
			i < own.length ? roleColor(id, `colors.${scheme}.series.${i}`, own[i]) : "initial";
	return out;
}
