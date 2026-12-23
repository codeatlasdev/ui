// ─── Props BarChart and LineChart share ──────────────────────────────────────────────────────────────
import type { Snippet } from "svelte";
import type { CartesianSeries, ChartSelection, ReferenceLine } from "./types.js";

export interface CartesianChartProps {
	/** Names the picture for assistive technology, which reads its data as a table. */
	label?: string;
	/** One or more named series sharing one category axis. Each can also set `type`, `stack`, `axis`, `dashed`, `curve`, `area` or `[low, high]` data. */
	series: CartesianSeries[];
	/** Category labels, one per data point. */
	categories: string[];
	/** Formats value-axis ticks and tooltip values, e.g. `` (v) => `$${v}k` `` */
	valueFormatter?: (value: number) => string;
	/** Formats value-axis ticks only; `valueFormatter` keeps the tooltip. Use `moneyAxis()` for amounts in cents: short ticks on the axis, the exact value in the tooltip. */
	axisFormatter?: (value: number) => string;
	/** Formats the ticks and tooltip values of the right axis (the series with `axis: "right"`). Default: the locale's number format. */
	rightValueFormatter?: (value: number) => string;
	/** Lowest value of the value axis (the left one). Default: from the data. */
	yMin?: number;
	/** Highest value of the value axis (the left one). Default: from the data. */
	yMax?: number;
	/** Distance between two ticks of the value axis, e.g. `1` for a 1 to 5 score. */
	yStep?: number;
	/** Lowest and highest value of the right axis. Default: from the data. */
	rightMin?: number;
	rightMax?: number;
	/** No category labels: a strip of bars too short to carry them. */
	hideCategories?: boolean;
	/** The tooltip's title, from its category. Default: the category. */
	titleFormatter?: (category: string) => string;
	/** `titleFormatter` that also gets the position in `categories`, to read the row. Wins over `titleFormatter`. */
	rowTitle?: (category: string, index: number) => string;
	/** A click on a bar or point, or its button from the keyboard. */
	onselect?: (selection: ChartSelection) => void;
	/** Labelled lines at a value or a category, also read out as text. */
	referenceLines?: ReferenceLine[];
	height?: string;
	class?: string;
	/** No data yet (#1079): a baseline and a line of text in the same box (`emptyState` puts your own there). A chart with no points at all is empty without it; a series of zeros is data. */
	empty?: boolean;
	/** Caption under the placeholder ("Shows up after the first sale"), also its accessible name. */
	emptyLabel?: string;
	/** Your own content for the empty chart, in its box: an `EmptyState` with the next step. */
	emptyState?: Snippet;
	/** Data is on its way: a skeleton in the same box. */
	loading?: boolean;
}
