<script lang="ts">
	// ─── LineChart — pass data, get a themed chart ───────────────────────────────
	// No style/color/font props on purpose: the design system owns presentation, and there is no raw `option`.
	import type { ComponentProps } from "svelte";
	import type { CartesianChartProps } from "./cartesian-props.js";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { chartStatus } from "./option.js";
	import { useCartesian } from "./series/use-cartesian.js";

	/** Other attributes go to the root `<ChartCanvas>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "series" | "categories" | "yMin" | "yMax" | "yStep" | "rightMin" | "rightMax" | "hideCategories" | "titleFormatter" | "rowTitle" | "onselect" | "notes" | "picks" | "ondatum" | "referenceLines" | "rightValueFormatter" | "valueFormatter" | "axisFormatter" | "area" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "readable" | "gradientSeries" | "status" | "ghost" | "children">, CartesianChartProps {
		/** Fills the area under each line with a gradient down to transparent. */
		area?: boolean;
	}

	let { series, categories, valueFormatter, axisFormatter, rightValueFormatter, referenceLines, yMin, yMax, yStep, rightMin, rightMax, hideCategories, titleFormatter, rowTitle, onselect, area = false, height = "320px", class: className = "", empty = false, emptyLabel, loading = false, ...rest }: Props = $props();
	const status = $derived(chartStatus(loading, empty, series.some((s) => s.data.length > 0)));
	const cartesian = useCartesian();
	const built = $derived(cartesian({ series, categories, kind: "line", area, valueFormatter, axisFormatter, rightValueFormatter, referenceLines, yMin, yMax, yStep, rightMin, rightMax, hideCategories, titleFormatter, rowTitle, onselect }));
</script>

<ChartCanvas readable {...rest} {...built} {height} class={className} {status} ghost="line" {emptyLabel} />
