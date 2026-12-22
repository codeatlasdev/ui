// ─── Chart data contracts ─────────────────────────────────────────────────────
// Every chart component takes ONLY these data shapes — never raw ECharts
// options, styles, or colors. Theming (fonts, palette, glass tooltip, hover
// behavior, dark/light + preset reactivity) is handled internally.

/** One named series of numeric values, aligned to a shared `categories` axis. */
export interface ChartSeries {
	name: string;
	data: number[];
	/** Override the auto-assigned palette color for this series: a CSS colour or `var(--x)`, read on the chart. */
	color?: string;
}

/** name/value pair — pie, donut, and rose charts. */
export interface ChartSlice {
	name: string;
	value: number;
}

/** x/y point, optionally with a third dimension for bubble sizing. */
export type ScatterPoint = [x: number, y: number] | [x: number, y: number, size: number];

export interface ScatterSeries {
	name: string;
	data: ScatterPoint[];
	color?: string;
}

export interface RadarIndicator {
	name: string;
	max: number;
}

export interface RadarSeries {
	name: string;
	values: number[];
	color?: string;
}

/** [date (YYYY-MM-DD), value] — calendar heatmap. */
export type CalendarHeatmapPoint = [date: string, value: number];

/** [xIndex, yIndex, value] — matrix heatmap. */
export type MatrixHeatmapPoint = [x: number, y: number, value: number];

export type GaugeZoneColor = "success" | "warning" | "error" | "info" | "brand" | (string & {});

export interface GaugeZone {
	/** Upper bound of this zone, 0–1 as a fraction of min–max. */
	until: number;
	color: GaugeZoneColor;
}

export type SparklineTrend = "up" | "down" | "neutral";

/** One node of a treemap; a node with `children` is worth the sum of them, and its own `value` is ignored. */
export interface TreemapNode {
	name: string;
	value?: number;
	children?: TreemapNode[];
	/** A colour for this node: hex, rgb or `var(--x)`. */
	color?: string;
}

/** A flow from one named node to another; nodes are created from the names. */
export interface SankeyLink {
	source: string;
	target: string;
	value: number;
}

/** One period of a candlestick chart. */
export interface Candle {
	label: string;
	open: number;
	high: number;
	low: number;
	close: number;
}

/** The text alternative of a canvas chart: a table read by assistive technology, hidden on screen. */
export interface ChartTable {
	head: string[];
	rows: (string | number)[][];
}
