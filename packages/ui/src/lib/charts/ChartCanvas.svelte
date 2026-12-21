<script lang="ts">
	// ─── Low-level ECharts mount wrapper — internal ──────────────────────────────
	// Public chart components (LineChart, BarChart, ...) build a themed
	// EChartsOption and hand it here. Not exported from the package root;
	// consumers never touch ECharts directly.
	import { onDestroy, onMount } from "svelte";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { ECharts, EChartsOption } from "echarts";
	import { chartGradient } from "./gradient.js";
	import { chartPalette } from "./palette.js";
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
		/**
		 * Not ready yet (#1079): `loading` draws a skeleton, `empty` a dashed placeholder that cannot pass
		 * for data (outline only, no values). Both fill the chart's own box, so nothing moves when the
		 * data arrives; the canvas stays mounted underneath.
		 */
		status?: "ready" | "loading" | "empty";
		/** Shape of the placeholder. */
		ghost?: "line" | "bar";
		/** Caption under the placeholder ("Shows up after the first sale"), also its accessible name. */
		emptyLabel?: string;
	}

	let {
		option,
		height = "320px",
		class: className = "",
		gradientSeries = [],
		overlay,
		status = "ready",
		ghost = "line",
		emptyLabel,
		style,
		...rest
	}: Props = $props();
	const msg = useMessages(charts);
	/** Bar heights of the bar placeholder, a fixed shape: never a value. */
	const GHOST_BARS = [40, 62, 48, 78, 56, 88];

	const scope = useChartScope();
	let container = $state<HTMLDivElement | null>(null);
	let chart = $state<ECharts | null>(null);
	// Module-level so onDestroy can disconnect even if onMount's async chain
	// hasn't fully resolved before unmount.
	let ec: typeof import("echarts/core") | null = null;
	let ro: ResizeObserver | null = null;

	function applyGradients(opt: EChartsOption): EChartsOption {
		if (!ec || !gradientSeries.length) return opt;
		const series = Array.isArray(opt.series) ? [...opt.series] : [];
		if (!series.length) return opt;
		const palette = chartPalette(scope.el);
		const patched = series.map((s, i) => {
			if (!gradientSeries.includes(i) || !s || typeof s !== "object") return s;
			const row = s as Record<string, unknown>;
			const lineColor = (row.lineStyle as Record<string, unknown> | undefined)?.color as string | undefined;
			const itemColor = (row.itemStyle as Record<string, unknown> | undefined)?.color as string | undefined;
			const color =
				(typeof lineColor === "string" ? lineColor : null) ??
				(typeof itemColor === "string" ? itemColor : null) ??
				palette[i % palette.length];
			return { ...s, areaStyle: { ...(row.areaStyle as object | undefined), color: chartGradient(ec as any, color) } };
		});
		return { ...opt, series: patched as EChartsOption["series"] };
	}

	// Keep onMount synchronous so Svelte receives the cleanup function.
	// async onMount returns a Promise — Svelte can't call it as cleanup.
	onMount(() => {
		import("./echarts.js").then(({ default: echarts }) => {
			if (!container) return;
			ec = echarts;
			chart = echarts.init(container, null, { renderer: "canvas", locale: "EN" });
			chart.setOption(applyGradients(option));
			// rAF ensures flex/grid layout has settled before reading dimensions
			requestAnimationFrame(() => chart?.resize());
			ro = new ResizeObserver(() => chart?.resize());
			ro.observe(container);
		});
		return () => {
			ro?.disconnect();
			chart?.dispose();
		};
	});

	// Re-apply whenever the built option changes: new data, or a theme change (chart options
	// read tokens through `trackTheme`, so they re-derive when the scheme/preset/style flips).
	$effect(() => {
		if (chart) chart.setOption(applyGradients(option), { notMerge: false, lazyUpdate: false });
	});

	onDestroy(() => {
		ro?.disconnect();
		chart?.dispose();
	});
</script>

<div {...rest} class="ca-chart-wrap {className}" style="--chart-h:{height};{style ?? ''}" aria-busy={status === "loading" || undefined}>
	<div bind:this={container} class={['ca-chart-container', { 'ca-x-chart-hidden': status !== "ready" }]}></div>
	{#if status === "loading"}
		<div class="ca-chart-state ca-chart-skeleton" data-ca-chart-state="loading" role="img" aria-label={msg().charts.loading}></div>
	{:else if status === "empty"}
		<div class="ca-chart-state ca-chart-empty" data-ca-chart-state="empty" role="img" aria-label={emptyLabel ?? msg().charts.empty}>
			<svg class="ca-chart-ghost" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
				{#if ghost === "bar"}
					{#each GHOST_BARS as h, i (i)}
						<rect data-ca-ghost-mark x={4 + i * 16} y={40 - h * 0.38} width="10" height={h * 0.38} rx="1" />
					{/each}
				{:else}
					<path data-ca-ghost-mark d="M0 30 C 12 26, 20 14, 32 18 S 52 30, 64 20 S 84 6, 100 10" />
				{/if}
			</svg>
			{#if emptyLabel}<span class="ca-chart-empty__label" aria-hidden="true">{emptyLabel}</span>{/if}
		</div>
	{/if}
	{#if overlay}
		<div class="ca-chart-overlay">
			{@render overlay()}
		</div>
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
  	.ca-chart-ghost {
  		flex: 1;
  		width: 100%;
  		min-height: 0;
  		overflow: visible;
  	}
  	/* Outline only, dashed, in the secondary text colour: >= 3:1 on every surface, and never read as a value. */
  	.ca-chart-ghost [data-ca-ghost-mark] {
  		fill: none;
  		stroke: color-mix(in oklab, var(--ca-text-secondary) 85%, transparent);
  		stroke-width: 1.5;
  		stroke-dasharray: 4 3;
  		vector-effect: non-scaling-stroke;
  	}
  	.ca-chart-empty__label {
  		font-size: var(--ca-font-size-caption);
  		color: var(--ca-text-secondary);
  		text-align: center;
  	}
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
