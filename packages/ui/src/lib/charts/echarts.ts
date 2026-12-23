// Registers only what the chart components use; importing "echarts" pulls ~1.1 MB.
// Adding a series type or option component to a chart? Register it here.
import {
	BarChart,
	CandlestickChart,
	FunnelChart,
	GaugeChart,
	HeatmapChart,
	LineChart,
	PieChart,
	RadarChart,
	SankeyChart,
	ScatterChart,
	TreemapChart,
} from "echarts/charts";
import {
	AxisPointerComponent,
	CalendarComponent,
	GridComponent,
	LegendComponent,
	MarkLineComponent,
	RadarComponent,
	TooltipComponent,
	VisualMapComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { LegacyGridContainLabel } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
	BarChart,
	CandlestickChart,
	FunnelChart,
	GaugeChart,
	HeatmapChart,
	LineChart,
	PieChart,
	RadarChart,
	SankeyChart,
	ScatterChart,
	TreemapChart,
	AxisPointerComponent,
	CalendarComponent,
	GridComponent,
	LegendComponent,
	MarkLineComponent,
	RadarComponent,
	TooltipComponent,
	VisualMapComponent,
	CanvasRenderer,
	LegacyGridContainLabel,
]);

export default echarts;
