import { safeColor } from "../utils/safe-color.js";
import { chartPalette } from "./palette.js";
import { useChartScope } from "./tokens.js";

/**
 * The colour ECharts gives each named item: its own, else a palette slot by order of first appearance. Undefined
 * until mounted: the palette needs the real theme, so the server and the first client render agree. Call during init.
 */
export function useLegendDots(items: () => { name: string; color?: string }[]) {
	const scope = useChartScope();
	let palette = $state.raw<string[]>([]);
	$effect(() => {
		palette = chartPalette(scope.el);
	});
	const dots = $derived.by(() => {
		const auto = [
			...new Set(
				items()
					.filter((i) => !i.color)
					.map((i) => i.name)
			),
		];
		return items().map(
			(i) =>
				safeColor(i.color, "chart legend") ?? palette[auto.indexOf(i.name) % (palette.length || 1)]
		);
	});
	return () => dots;
}
