<script lang="ts">
	// ─── BarChart — pass data, get a themed chart ────────────────────────────────
	import type { ComponentProps } from "svelte";
	import type { CartesianChartProps } from "./cartesian-props.js";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartStatus } from "./option.js";
	import { useCartesian } from "./series/use-cartesian.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "categories" | "yMin" | "yMax" | "yStep" | "rightMin" | "rightMax" | "hideCategories" | "titleFormatter" | "rowTitle" | "onselect" | "notes" | "picks" | "ondatum" | "referenceLines" | "rightValueFormatter" | "valueFormatter" | "axisFormatter" | "horizontal" | "stacked" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "readable" | "gradientSeries" | "status" | "ghost" | "children">, CartesianChartProps {
		/** Render bars horizontally instead of vertically. */
		horizontal?: boolean;
		/** Stack all series into one column per category. */
		stacked?: boolean;
	}

	let {
		series,
		categories,
		valueFormatter,
		axisFormatter,
		rightValueFormatter,
		referenceLines,
		yMin,
		yMax,
		yStep,
		rightMin,
		rightMax,
		hideCategories,
		titleFormatter,
		rowTitle,
		onselect,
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
	const built = $derived(cartesian({ series, categories, kind: "bar", stacked, horizontal, valueFormatter, axisFormatter, rightValueFormatter, referenceLines, yMin, yMax, yStep, rightMin, rightMax, hideCategories, titleFormatter, rowTitle, onselect }));
</script>

<ChartCanvas readable {...rest} {...built} {height} class={className} {status} ghost="bar" {emptyLabel} />
