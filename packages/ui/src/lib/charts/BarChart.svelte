<script lang="ts">
	// ─── BarChart — pass data, get a themed chart ────────────────────────────────
	import type { ComponentProps, Snippet } from "svelte";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartStatus } from "./option.js";
	import { useCartesian } from "./series/cartesian.js";
	import type { CartesianSeries } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "categories" | "rightValueFormatter" | "valueFormatter" | "axisFormatter" | "horizontal" | "stacked" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "gradientSeries" | "status" | "ghost" | "children"> {
		/** One or more named series. Each can also set `type`, `stack`, `axis`, `dashed`, `curve`, `area` or `[low, high]` data. */
		series: CartesianSeries[];
		categories: string[];
		valueFormatter?: (value: number) => string;
		/** Formats y-axis (value-axis) ticks only; `valueFormatter` keeps the tooltip. Use `moneyAxis()` for amounts in cents: short ticks on the axis, the exact value in the tooltip. */
		axisFormatter?: (value: number) => string;
		/** Formats the ticks and tooltip values of the right axis (the series with `axis: "right"`). Default: the locale's number format. */
		rightValueFormatter?: (value: number) => string;
		/** Render bars horizontally instead of vertically. */
		horizontal?: boolean;
		/** Stack all series into one column per category. */
		stacked?: boolean;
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

	let {
		series,
		categories,
		valueFormatter,
		axisFormatter,
		rightValueFormatter,
		horizontal = false,
		stacked = false,
		height = "320px",
		class: className = "",
		empty = false,
		emptyLabel,
		loading = false,
		...rest
	}: Props = $props();
	const status = $derived(chartStatus(loading, empty, series.some((s) => s.data.length > 0)));
	const cartesian = useCartesian();
	const built = $derived(cartesian({ series, categories, kind: "bar", stacked, horizontal, valueFormatter, axisFormatter, rightValueFormatter }));
</script>

<ChartCanvas {...rest} option={built.option} {height} class={className} gradientSeries={built.gradient} {status} ghost="bar" {emptyLabel} />
