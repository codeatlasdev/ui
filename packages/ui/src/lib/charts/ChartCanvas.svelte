<script lang="ts">
	// ─── The host of one ECharts option ───────────────────────────────────────────
	// Every chart of `./charts` builds a themed option and hands it here, and an app does the same for what the
	// built-in charts cannot say: mounting, resize, theme, `var()` colours, loading and empty come with it.
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { EChartsOption } from "echarts";
	import { useEChart } from "./echart.svelte.js";
	import { chartTable } from "./chart-table.js";
	import { useCardTitle } from "./card-legend.js";
	import "./chart-canvas.css";
	import ChartDataTable from "./ChartDataTable.svelte";
	import ChartEmpty from "./ChartEmpty.svelte";
	import ChartPicks from "./ChartPicks.svelte";
	import type { ChartPick } from "./series/selection.js";
	import { charts } from "../i18n/groups/charts.js";
	import { devWarn } from "../utils/dev-warn.js";
	import { useMessages } from "../i18n/state.svelte.js";
	/** Other attributes go to the root `<div>`. */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children" | "aria-busy"> {
		option: EChartsOption;
		height?: string;
		class?: string;
		/** `false` draws without entry or update animation; `prefers-reduced-motion: reduce` does the same on its own. */
		animate?: boolean;
		/**
		 * Series indices that should get a canvas gradient area fill.
		 * Resolved against the series' own lineStyle.color → itemStyle.color →
		 * palette. Public chart components pass this; consumers never see it.
		 */
		gradientSeries?: number[];
		/** Accessible name of the picture and caption of its table. Always pass one. */
		label?: string;
		/** The data follows the canvas as a table read by assistive technology. */
		readable?: boolean;
		/** What the picture shows beyond its data, one line each, for assistive technology. */
		notes?: string[];
		/** One button per datum: the keyboard path of `ondatum`. */
		picks?: ChartPick[];
		/** A datum was clicked. */
		ondatum?: (index: number, series?: string) => void;
		/** pointer-events:none overlay slot (e.g. center KPI label in a donut). */
		overlay?: Snippet;
		/** Drawn under the plot, inside `height`: the plot gives up the room it takes. */
		footer?: Snippet;
		/** The data index under the pointer, `null` once it leaves. */
		onhover?: (index: number | null) => void;
		/**
		 * Not ready yet (#1079): `loading` draws a skeleton, `empty` a baseline and a line of text. Both fill the
		 * chart's own box, so nothing moves when the data arrives; the canvas stays mounted underneath.
		 */
		status?: "ready" | "loading" | "empty";
		/** The baseline of `empty`: `bar` puts six stubs on it, `none` leaves the default words out (a sparkline is too small). */
		ghost?: "line" | "bar" | "none";
		/** What `empty` says ("Shows up after the first sale"). Default: "No data yet". */
		emptyLabel?: string;
		/** Your own content for `empty`, in the chart's box: an `EmptyState` with the next step. The box grows to hold it. */
		emptyState?: Snippet;
	}

	let {
		option,
		height = "320px",
		class: className = "",
		animate = true,
		gradientSeries = [],
		label,
		readable = false,
		notes,
		picks,
		ondatum,
		overlay,
		footer,
		onhover,
		status = "ready",
		ghost = "line",
		emptyLabel,
		emptyState,
		style,
		...rest
	}: Props = $props();
	const msg = useMessages(charts);
	const cardTitle = useCardTitle();
	const own = $derived(status === "empty" ? emptyState : undefined);
	const under = $derived(status === "ready" ? footer : undefined);

	const given = $derived(label ?? (rest["aria-label"] as string | undefined) ?? (readable ? cardTitle() : undefined));
	const name = $derived(given ?? msg().charts.chart);
	const table = $derived(readable && status === "ready" ? chartTable(option, name, msg().charts) : undefined);
	$effect(() => {
		// Once per chart, told apart by what it draws.
		if (readable && status === "ready" && !given)
			devWarn(`chart-name:${table?.head.join()}`, `A chart with no \`label\` is announced as "${name}". Pass label="Revenue by month".`);
	});

	let container = $state<HTMLDivElement | null>(null);
	useEChart({
		container: () => container,
		option: () => option,
		empty: () => status === "empty",
		gradientSeries: () => gradientSeries,
		animate: () => animate,
		onhover: () => onhover,
		ondatum: () => ondatum,
	});
</script>

<div {...rest} class="ca-chart-wrap {className}" data-own-empty={own ? "" : undefined} data-footer={under ? "" : undefined} style="--chart-h:{height};{style ?? ''}" aria-busy={status === "loading" || undefined}>
	<div bind:this={container} class={['ca-chart-container', { 'ca-x-chart-hidden': status !== "ready" }]} role={table || given ? "img" : undefined} aria-label={table || given ? name : undefined}></div>
	{#if table}<ChartDataTable {name} {table} />{/if}
	{#if status === "loading"}
		<div class="ca-chart-state ca-chart-skeleton" data-ca-chart-state="loading" role="img" aria-label={msg().charts.loading}></div>
	{:else if own}
		<div class="ca-chart-state" data-ca-chart-state="custom">{@render own()}</div>
	{:else if status === "empty"}
		<div class="ca-chart-state ca-chart-empty" data-ca-chart-state="empty" role="img" aria-label={emptyLabel ?? msg().charts.empty}>
			<ChartEmpty {ghost} label={emptyLabel ?? (ghost === "none" ? undefined : msg().charts.empty)} />
		</div>
	{/if}
	{#if overlay}
		<div class="ca-chart-overlay">
			{@render overlay()}
		</div>
	{/if}
	{@render under?.()}
	{#if picks && status === "ready"}
		<ChartPicks items={picks} />
	{/if}
	{#if notes && status === "ready"}
		<ul class="ca-sr-only">
			{#each notes as note, i (i)}<li>{note}</li>{/each}
		</ul>
	{/if}
</div>
