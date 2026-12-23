// What `useEChart` reads from its component.
import type { EChartsOption } from "echarts";

export interface MountedChart {
	container: () => HTMLDivElement | null;
	option: () => EChartsOption;
	/** Nothing to draw yet: ECharts is not asked for. */
	empty: () => boolean;
	gradientSeries: () => readonly number[];
	animate: () => boolean;
	onhover: () => ((index: number | null) => void) | undefined;
	ondatum: () => ((index: number, series?: string) => void) | undefined;
}
