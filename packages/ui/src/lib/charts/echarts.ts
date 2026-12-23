// What every chart needs; importing "echarts" pulls ~1.1 MB. A series type loads when an option names it
// (#2687): adding one is a file in register/ and a line in `loaders`.
import {
	AxisPointerComponent,
	GridComponent,
	LegendComponent,
	TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { LegacyGridContainLabel } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
	AxisPointerComponent,
	GridComponent,
	LegendComponent,
	TooltipComponent,
	CanvasRenderer,
	LegacyGridContainLabel,
]);

const loaders: Record<string, () => Promise<{ default: Parameters<typeof echarts.use>[0] }>> = {
	bar: () => import("./register/cartesian.js"),
	line: () => import("./register/cartesian.js"),
	pie: () => import("./register/pie.js"),
	radar: () => import("./register/radar.js"),
	heatmap: () => import("./register/heatmap.js"),
	scatter: () => import("./register/scatter.js"),
	gauge: () => import("./register/gauge.js"),
	funnel: () => import("./register/funnel.js"),
	treemap: () => import("./register/treemap.js"),
	sankey: () => import("./register/sankey.js"),
	candlestick: () => import("./register/candlestick.js"),
};

/** Registers the series types `option` names; a chart must wait for it before `init`. */
export function register(option: { series?: unknown }): Promise<unknown> {
	return Promise.all(
		[option.series].flat().map(async (s) => {
			const type = (s as { type?: string } | undefined)?.type ?? "";
			if (loaders[type]) echarts.use((await loaders[type]()).default);
		})
	);
}

export default echarts;
