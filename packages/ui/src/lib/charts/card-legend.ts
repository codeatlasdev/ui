// ─── One legend per card (#2328) ───────────────────────────────────────────────────────────────────
// `ChartCard` says whether it draws the legend; the chart inside then draws none.
import type { EChartsOption } from "echarts";
import { getContext, setContext } from "svelte";

const CARD_LEGEND = Symbol("ca-chart-card-legend");

export function setCardLegend(shown: () => boolean): void {
	setContext(CARD_LEGEND, shown);
}

/** Call during init. The returned function takes the chart's legend, and the room it kept for it, out of an option. */
export function useCardLegend(): (option: EChartsOption) => EChartsOption {
	const shown = getContext<(() => boolean) | undefined>(CARD_LEGEND);
	return (option) => {
		if (!shown?.() || !(option.legend as { show?: boolean } | undefined)?.show) return option;
		const grid = option.grid as { bottom?: number } | undefined;
		return {
			...option,
			legend: { ...(option.legend as object), show: false },
			// 36 is the theme's room for a legend (theme.ts); 8 is its room without one.
			...(grid?.bottom === 36 ? { grid: { ...grid, bottom: 8 } } : {}),
		};
	};
}
