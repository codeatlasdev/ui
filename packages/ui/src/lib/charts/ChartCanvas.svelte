<script lang="ts">
	// ─── Low-level ECharts mount wrapper — internal ──────────────────────────────
	// Public chart components (LineChart, BarChart, ...) build a themed
	// EChartsOption and hand it here. Not exported from the package root;
	// consumers never touch ECharts directly.
	import { onDestroy } from "svelte";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { ECharts, EChartsOption } from "echarts";
	import { useCardLegend } from "./card-legend.js";
	import ChartEmpty from "./ChartEmpty.svelte";
	import { applyGradients } from "./gradient.js";
	import { chartPalette } from "./palette.js";
	import { resolveColors } from "./resolve-colors.js";
	import { useChartScope } from "./tokens.js";
	import { charts } from "../i18n/groups/charts.js";
	import { useMessages } from "../i18n/state.svelte.js";

	/** Other attributes go to the root `<div>`. */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children" | "aria-busy"> {
		option: EChartsOption;
		height?: string;
		class?: string;
		/**
		 * Series indices that should get a canvas gradient area fill.
		 * Resolved against the series' own lineStyle.color → itemStyle.color →
		 * palette. Public chart components pass this; consumers never see it.
		 */
		gradientSeries?: number[];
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
		gradientSeries = [],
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

	const scope = useChartScope();
	const withoutCardLegend = useCardLegend();
	let container = $state<HTMLDivElement | null>(null);
	let chart = $state<ECharts | null>(null);
	// At this level so onDestroy can release them, whenever the import resolves.
	let ec: typeof import("echarts/core") | null = null;
	let ro: ResizeObserver | null = null;

	/** The option as ECharts gets it: `var()` resolved on this element (or the scope that does not hold it), then the area fills. */
	function painted(): EChartsOption {
		const el = scope.el && !scope.el.contains(container) ? scope.el : container;
		const resolved = resolveColors(withoutCardLegend(option), el);
		return gradientSeries.length ? applyGradients(ec as any, resolved, gradientSeries, chartPalette(scope.el)) : resolved;
	}

	// ECharts is loaded by the first chart that has data on its way: an empty one never asks for it (#2235).
	let started = false;
	$effect(() => {
		if (status === "empty" || started) return;
		started = true;
		import("./echarts.js").then(({ default: echarts }) => {
			if (!container) return;
			ec = echarts;
			chart = echarts.init(container, null, { renderer: "canvas", locale: "EN" });
			chart.setOption(painted());
			chart.on("mouseover", (e) => onhover?.(e.dataIndex));
			chart.on("mouseout", () => onhover?.(null));
			// rAF ensures flex/grid layout has settled before reading dimensions
			requestAnimationFrame(() => chart?.resize());
			ro = new ResizeObserver(() => chart?.resize());
			ro.observe(container);
		});
	});

	// Re-apply whenever the built option changes: new data, or a theme change (chart options
	// read tokens through `trackTheme`, so they re-derive when the scheme/preset/style flips).
	$effect(() => {
		if (chart) chart.setOption(painted(), { notMerge: false, lazyUpdate: false });
	});

	onDestroy(() => {
		ro?.disconnect();
		chart?.dispose();
	});
</script>

<div {...rest} class="ca-chart-wrap {className}" data-own-empty={own ? "" : undefined} data-footer={under ? "" : undefined} style="--chart-h:{height};{style ?? ''}" aria-busy={status === "loading" || undefined}>
	<div bind:this={container} class={['ca-chart-container', { 'ca-x-chart-hidden': status !== "ready" }]}></div>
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
