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

/** What was picked: the datum's index, and the series' name on `BarChart` and `LineChart`. */
export interface ChartSelection {
	index: number;
	series?: string;
}

/** A series of `BarChart` or `LineChart`, which can mix both, stack in groups and use a second value axis. */
export interface CartesianSeries extends Omit<ChartSeries, "data"> {
	/** `null` leaves a gap. `[low, high]` points draw a band instead of a bar or a line. */
	data: (number | null | [low: number, high: number])[];
	/** How this series is written in the tooltip. Default: the formatter of its axis. */
	format?: (value: number) => string;
	/** `format` that also gets the position in `categories`, to read the row. Wins over `format`. */
	rowFormat?: (value: number, index: number) => string;
	/** Default: the chart it is in. */
	type?: "bar" | "line";
	/** Series with the same `stack` share a column (or add up, for lines). */
	stack?: string;
	/** `right` uses a second value axis (on top when the chart is `horizontal`), with `rightValueFormatter`. */
	axis?: "left" | "right";
	/** Bar series only: a colour per category, over `color`; a hole keeps the series colour. */
	colors?: (string | undefined)[];
	/** Line series only: `true`, or the dash and gap lengths. */
	dashed?: boolean | [dash: number, gap: number];
	/** Line series only: points that stay drawn, all of them or one flag per category. */
	dots?: boolean | boolean[];
	/** Diameter of those points. Default 8. */
	dotSize?: number;
	/** Line series only: its width. */
	strokeWidth?: number;
	/** Bar series only: the widest a bar gets. */
	barWidth?: number;
	/** Bar series only: how round its free end is. Default 6. */
	radius?: number;
	/** 0 to 1: the fill of a bar or an area (a projection beside what happened). */
	opacity?: number;
	/** `false`: `onselect` skips this series. */
	selectable?: boolean;
	/** Line series and bands. Default `smooth`. */
	curve?: "smooth" | "linear" | "step" | "step-start" | "step-end";
	/** Line series only: fills under the line. Default: the chart's `area`. */
	area?: boolean;
}

/** A line across a `BarChart` or `LineChart`: a target, zero, "today". */
export interface ReferenceLine {
	/** `y` marks a value, `x` a category (in a horizontal `BarChart` the line turns with the bars). */
	axis: "x" | "y";
	/** A number for `y`, one of `categories` for `x`. */
	value: number | string;
	/** `right`: a `y` line measured on the right axis. */
	side?: "left" | "right";
	/** Colour of the line. Default `neutral`; `subtle` for a zero line. */
	tone?: "neutral" | "subtle" | "brand" | "success" | "warning" | "error" | "info";
	/** Written on the line. Default: the value. */
	label?: string;
	dashed?: boolean;
}

/** name/value pair — pie, donut, and rose charts. */
export interface ChartSlice {
	name: string;
	value: number;
	/** This slice's own colour: a CSS colour or `var(--x)`. */
	color?: string;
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
	dashed?: boolean;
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
	/** How many rows the data has, when `rows` holds only the first of them. */
	total?: number;
}
