// ─── Colours of the metric bars (RankedBar, SegmentedBar): the chart palette, read on the client ───────
import { assignChartColors, chartPalette } from "./palette.js";
import { useChartScope } from "./tokens.js";

/**
 * Hex colours for `keys` from the active chart palette, re-read when the theme changes. Empty until the
 * component has mounted: the palette needs the real theme, so the server and the first client render
 * agree (the bars use their CSS fallback) and nothing mismatches while hydrating. Call during init.
 * Colours follow the key, so two rows with one label share a colour (the rows still render apart, #1811);
 * give a row its own `color` to tell them apart.
 */
export function chartColors(keys: () => string[], series: () => boolean) {
	const scope = useChartScope();
	let brand = $state<string | undefined>();
	let byKey = $state.raw<Record<string, string>>({});
	$effect(() => {
		const el = scope.el;
		brand = chartPalette(el)[0];
		byKey = series() ? assignChartColors(keys(), { scope: el }) : {};
	});
	return {
		/** The brand colour (first of the palette). */
		get brand() {
			return brand;
		},
		/** The colour `assignChartColors` gives `key` (series mode only). */
		of: (key: string) => (Object.hasOwn(byKey, key) ? byKey[key] : undefined),
	};
}
