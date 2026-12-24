// ─── One legend per card (#2328) ───────────────────────────────────────────────────────────────────
// `ChartCard` says whether it draws the legend; the chart inside then draws none.
import type { EChartsOption } from "echarts";
import { getContext, setContext } from "svelte";

const CARD_LEGEND = Symbol("ca-chart-card-legend");

export function setCardLegend(shown: () => boolean): void {
	setContext(CARD_LEGEND, shown);
}

/** Whether the card around draws the legend. Call during init. */
export function useCardDrawsLegend(): () => boolean {
	const shown = getContext<(() => boolean) | undefined>(CARD_LEGEND);
	return () => !!shown?.();
}

const CARD_TITLE = Symbol("ca-chart-card-title");

/** A chart with no `label` is named by the card around it. */
export function setCardTitle(title: () => string): void {
	setContext(CARD_TITLE, title);
}

/** Call during init. */
export function useCardTitle(): () => string | undefined {
	const title = getContext<(() => string) | undefined>(CARD_TITLE);
	return () => title?.();
}

/** Call during init. The returned function takes the chart's legend, and the room it kept for it, out of an option. */
export function useCardLegend(): (option: EChartsOption) => EChartsOption {
	const shown = useCardDrawsLegend();
	return (option) => {
		if (!shown() || !(option.legend as { show?: boolean } | undefined)?.show) return option;
		const grid = option.grid as { bottom?: number } | undefined;
		// The theme keeps 28 more under the plot for a legend (theme.ts); a chart with an axis name adds to that.
		const bottom = grid?.bottom ?? 0;
		return {
			...option,
			legend: { ...(option.legend as object), show: false },
			...(bottom >= 36 ? { grid: { ...grid, bottom: bottom - 28 } } : {}),
		};
	};
}
