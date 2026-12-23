<script lang="ts">
	// ─── Low-level ECharts mount wrapper — internal ──────────────────────────────
	// Public chart components (LineChart, BarChart, ...) build a themed
	// EChartsOption and hand it here. Not exported from the package root;
	// consumers never touch ECharts directly.
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { EChartsOption } from "echarts";
	import { useEChart } from "./echart.svelte.js";
	import { chartTable } from "./chart-table.js";
	import ChartEmpty from "./ChartEmpty.svelte";
	import ChartPicks from "./ChartPicks.svelte";
	import type { ChartPick } from "./series/selection.js";
	import { charts } from "../i18n/groups/charts.js";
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
		/** Accessible name of the picture and caption of its table. */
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
	const own = $derived(status === "empty" ? emptyState : undefined);
	const under = $derived(status === "ready" ? footer : undefined);

	const name = $derived(label ?? msg().charts.chart);
	const table = $derived(readable && status === "ready" ? chartTable(option, name) : undefined);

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
	<div bind:this={container} class={['ca-chart-container', { 'ca-x-chart-hidden': status !== "ready" }]} role={table || label ? "img" : undefined} aria-label={table || label ? name : undefined}></div>
	{#if table}
		<table class="ca-sr-only">
			<caption>{name}</caption>
			<thead><tr>{#each table.head as h, i (i)}<th scope="col">{h}</th>{/each}</tr></thead>
			<tbody>
				{#each table.rows as row, r (r)}
					<tr>{#each row as cell, c (c)}{#if c === 0}<th scope="row">{cell}</th>{:else}<td>{cell}</td>{/if}{/each}</tr>
				{/each}
			</tbody>
		</table>
	{/if}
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

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	/* Chart roles (#1129), declared where charts live so the core stylesheet does not carry them. On
  	 * every element that re-resolves theme tokens, so a dark island gets its own values. "Other" is the
  	 * one gray of a chart; the rest name meanings. All >= 3:1 on the card. */
  	:global(:root, [data-ca-tokens], [data-theme-scope], [data-preset]) {
  		--ca-chart-other: var(--ca-text-secondary);
  		--ca-chart-positive: var(--ca-semantic-success);
  		--ca-chart-negative: var(--ca-semantic-error);
  		--ca-chart-neutral: var(--ca-text-hint);
  		--ca-chart-accent: var(--ca-brand-text);
  	}
  	.ca-chart-wrap {
  		position: relative;
  		height: var(--chart-h, 300px);
  		border-radius: var(--ca-radius-lg);
  		overflow: hidden;
  	}

  	.ca-chart-container {
  		width: 100%;
  		height: 100%;
  	}
  	.ca-x-chart-hidden {
  		visibility: hidden;
  	}
  	/* A canvas keeps its theme colours under forced colors: it keeps the theme surface behind it too, or
  	   light text would sit on a forced white page. */
  	@media (forced-colors: active) {
  		.ca-chart-container {
  			forced-color-adjust: none;
  			background: var(--ca-surface-fill, var(--ca-bg-body));
  		}
  	}
  	.ca-chart-state {
  		position: absolute;
  		inset: 0;
  		display: flex;
  		flex-direction: column;
  		align-items: center;
  		justify-content: center;
  		gap: var(--ca-space-1);
  	}
  	.ca-chart-skeleton {
  		background: var(--ca-skeleton-bg, var(--ca-action-hover));
  		border-radius: inherit;
  	}
  	.ca-chart-wrap[data-own-empty] {
  		display: grid;
  		height: auto;
  		min-height: var(--chart-h, 300px);
  	}
  	[data-own-empty] > .ca-chart-container {
  		position: absolute;
  		inset: 0;
  	}
  	[data-own-empty] > .ca-chart-state { position: static; }
  	.ca-chart-wrap[data-footer] {
  		display: grid;
  		grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
  		row-gap: var(--ca-space-3);
  	}
  	/* Out of flow, and still measured by the plot's row. */
  	[data-footer] > .ca-chart-overlay { grid-row: 1 / 2; }
  	.ca-chart-overlay {
  		position: absolute;
  		inset: 0;
  		pointer-events: none;
  		display: flex;
  		align-items: center;
  		justify-content: center;
  	}
}
</style>
