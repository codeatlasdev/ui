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
const loaded = new Set<string>();

/** Registers the series types of `option`, then calls `draw`: at once when they all are. */
export function withTypes(option: { series?: unknown }, draw: () => void): void {
	const pending = register(option);
	if (pending) void pending.then(draw);
	else draw();
}

/** `undefined` when every type is registered, else when they will be. */
export function register(option: { series?: unknown }): Promise<unknown> | undefined {
	const types = [option.series]
		.flat()
		.map((s) => (s as { type?: string } | undefined)?.type ?? "")
		.filter((type) => !loaded.has(type) && loaders[type]);
	if (!types.length) return;
	return Promise.all(
		types.map(async (type) => {
			echarts.use((await loaders[type]()).default);
			loaded.add(type);
		})
	);
}

export default echarts;
