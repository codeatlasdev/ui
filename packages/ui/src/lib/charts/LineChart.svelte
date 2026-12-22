<script lang="ts">
	// ─── LineChart — pass data, get a themed chart ───────────────────────────────
	// No style/color/font props on purpose: the design system owns presentation, and there is no raw `option`.
	import type { ComponentProps, Snippet } from "svelte";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartStatus } from "./option.js";
	import { useCartesian } from "./series/cartesian.js";
	import type { CartesianSeries } from "./types.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "categories" | "rightValueFormatter" | "valueFormatter" | "axisFormatter" | "area" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "gradientSeries" | "status" | "ghost" | "children"> {
		/** One or more named series sharing the same category axis. */
		series: CartesianSeries[];
		/** X-axis labels, one per data point. */
		categories: string[];
		/** Formats y-axis ticks and tooltip values, e.g. `(v) => \`$${v}k\`` */
		valueFormatter?: (value: number) => string;
		/** Formats y-axis (value-axis) ticks only; `valueFormatter` keeps the tooltip. Use `moneyAxis()` for amounts in cents: short ticks on the axis, the exact value in the tooltip. */
		axisFormatter?: (value: number) => string;
		/** Formats the ticks and tooltip values of the right axis (the series with `axis: "right"`). Default: the locale's number format. */
		rightValueFormatter?: (value: number) => string;
		/** Fills the area under each line with a gradient down to transparent. */
		area?: boolean;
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

	let { series, categories, valueFormatter, axisFormatter, rightValueFormatter, area = false, height = "320px", class: className = "", empty = false, emptyLabel, loading = false, ...rest }: Props = $props();
	const status = $derived(chartStatus(loading, empty, series.some((s) => s.data.length > 0)));
	const cartesian = useCartesian();
	const built = $derived(cartesian({ series, categories, kind: "line", area, valueFormatter, axisFormatter, rightValueFormatter }));
</script>

<ChartCanvas {...rest} option={built.option} {height} class={className} gradientSeries={built.gradient} {status} ghost="line" {emptyLabel} />
