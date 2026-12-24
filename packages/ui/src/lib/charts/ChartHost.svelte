<script lang="ts">
	// ─── The chart host of `./charts`, exported as `ChartCanvas`: an option of your own, themed like the rest ───
	import type { ComponentProps } from "svelte";
	import ChartCanvas from "./ChartCanvas.svelte";
	import { withChartTheme } from "./theme.js";
	import { useChartScope } from "./tokens.js";

	/**
	 * ChartCanvas: an ECharts `option` the built-in charts cannot express, with what they have: mounting, resize,
	 * the theme (also inside a theme island), `var()` colours, loading and empty states, and the data as a table for
	 * assistive technology (categories or slices; say the rest in `notes`).
	 *
	 * Series types load by name (`bar`, `line`, `pie`, …). Another component or series is registered once by the app:
	 * `import { use } from "echarts/core"; use([MarkAreaComponent])`. Other attributes go to the root `<div>`.
	 *
	 *   <ChartCanvas {option} label="Forecast" />
	 */
	interface Props extends Omit<ComponentProps<typeof ChartCanvas>, "gradientSeries" | "readable" | "footer" | "picks" | "ondatum" | "onhover" | "option" | "label"> {
		/** Any ECharts option; the theme is merged under it. */
		option: ComponentProps<typeof ChartCanvas>["option"];
		/** Accessible name of the picture and caption of its table. Always pass one. */
		label?: string;
	}

	let { option, ...rest }: Props = $props();
	const scope = useChartScope();
	// With no axis it is a pie, a gauge or a radar: the theme then draws no grid and answers per item.
	const themed = $derived(
		withChartTheme(
			option.xAxis || option.yAxis ? option : { ...option, tooltip: { trigger: "item", ...option.tooltip } },
			scope.el
		)
	);
</script>

<ChartCanvas readable {...rest} option={themed} />
