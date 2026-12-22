<script lang="ts">
	// ─── ChartCard — the card a chart lives in ───────────────────────────────────
	// A title, a dot legend, and one body box whose height never changes: ready, loading, empty and
	// error all fill it, so nothing below moves when the data arrives or fails.
	import type { ComponentProps, Snippet } from "svelte";
	import Button from "../components/Button/Button.svelte";
	import Card from "../components/Card/Card.svelte";
	import { charts } from "../i18n/groups/charts.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import type { HeadingLevel } from "../types.js";
	import { devWarn } from "../utils/dev-warn.js";
	import { setCardLegend } from "./card-legend.js";
	import { chartPalette } from "./palette.js";
	import { useChartScope } from "./tokens.js";
	import type { ChartSeries } from "./types.js";

	/** Other attributes go to the root `<Card>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof Card>, "title" | "description" | "headingLevel" | "series" | "legend" | "status" | "height" | "emptyLabel" | "errorLabel" | "onretry" | "actions" | "class" | "children" | "headerActions" | "style"> {
		/** Card title. */
		title: string;
		/** A line under the title: the period, the unit, what is counted. */
		description?: string;
		/** Renders the title as `<h2>`–`<h6>`. Omit for a plain paragraph. */
		headingLevel?: HeadingLevel;
		/** The series the chart draws: the same array you hand to the chart (`name`, optional `color`). Two or more need a legend. */
		series?: Pick<ChartSeries, "name" | "color">[];
		/** Show the dot legend. On by default from two series; `legend={false}` with two or more warns in dev. */
		legend?: boolean;
		/** `ready` shows the chart (children); the others fill the same box with a placeholder. */
		status?: "ready" | "loading" | "empty" | "error";
		/** Height of the body box in every status. Charts inside fill it. */
		height?: string;
		/** Caption of the empty state, also its accessible name. */
		emptyLabel?: string;
		/** Message of the error state. */
		errorLabel?: string;
		/** Shows a retry button in the error state. */
		onretry?: () => void;
		/** Actions aligned to the end of the header. */
		actions?: Snippet;
		class?: string;
		/** The chart. */
		children?: Snippet;
	}

	let {
		title,
		description,
		headingLevel,
		series = [],
		legend,
		status = "ready",
		height = "320px",
		emptyLabel,
		errorLabel,
		onretry,
		actions,
		class: className = "",
		children,
		...rest
	}: Props = $props();

	const msg = useMessages(charts);
	const scope = useChartScope();
	const showLegend = $derived(legend ?? series.length >= 2);

	setCardLegend(() => showLegend);

	// The palette needs the real theme: read on the client after mount, so the server and the first client
	// render agree (the dots use their CSS fallback) and a theme change re-colours them.
	let palette = $state.raw<string[]>([]);
	$effect(() => {
		palette = chartPalette(scope.el);
	});

	// ECharts hands out palette slots by name, only to the series with no colour of their own.
	const dots = $derived.by(() => {
		const auto = [...new Set(series.filter((s) => !s.color).map((s) => s.name))];
		return series.map((s) => s.color ?? palette[auto.indexOf(s.name) % (palette.length || 1)]);
	});

	$effect(() => {
		if (series.length >= 2 && legend === false)
			devWarn(
				"chart-card-legend",
				`<ChartCard> "${title}" draws ${series.length} series with \`legend={false}\`: colour alone cannot tell them apart. Keep the legend (the default) or name the series another way.`
			);
	});
</script>

<Card {...rest} {title} {headingLevel} headerActions={actions} class="ca-chart-card {className}" style="--ca-chart-card-h:{height}">
	{#if description}
		<p class="ca-chart-card__description">{description}</p>
	{/if}
	{#if showLegend}
		<ul class="ca-chart-card__legend" aria-label={msg().charts.legend}>
			{#each series as s, i}
				{@const color = dots[i]}
				<li class="ca-chart-card__legend-item">
					<span class="ca-chart-card__dot" style={color ? `--ca-chart-card-dot:${color}` : undefined} aria-hidden="true"></span>
					{s.name}
				</li>
			{/each}
		</ul>
	{/if}
	<div class="ca-chart-card__body" data-status={status} aria-busy={status === "loading" || undefined}>
		{#if status === "ready"}
			{@render children?.()}
		{:else if status === "loading"}
			<div class="ca-chart-card__state ca-chart-card__skeleton" role="img" aria-label={msg().charts.loading}></div>
		{:else if status === "empty"}
			<div class="ca-chart-card__state ca-chart-card__empty" role="img" aria-label={emptyLabel ?? msg().charts.empty}>
				<span aria-hidden="true">{emptyLabel ?? msg().charts.empty}</span>
			</div>
		{:else}
			<div class="ca-chart-card__state" role="alert">
				<span>{errorLabel ?? msg().charts.error}</span>
				{#if onretry}<Button variant="outlined" size="sm" onclick={onretry}>{msg().charts.retry}</Button>{/if}
			</div>
		{/if}
	</div>
</Card>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	/* Sits under the title: it takes back part of the header's bottom space. */
	.ca-chart-card__description {
		margin: calc(-1 * var(--ca-space-2)) 0 var(--ca-space-3);
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-chart-card__legend {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-1) var(--ca-space-4);
		margin: 0 0 var(--ca-space-3);
		padding: 0;
		list-style: none;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-chart-card__legend-item {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-1-5);
	}
	.ca-chart-card__dot {
		inline-size: var(--ca-space-2);
		block-size: var(--ca-space-2);
		border-radius: 50%;
		flex-shrink: 0;
		background: var(--ca-chart-card-dot, var(--ca-chart-accent, var(--ca-brand-text)));
	}
	/* One box in every status: the chart, the skeleton, the empty note and the error all fill it. */
	.ca-chart-card__body {
		position: relative;
		height: var(--ca-chart-card-h, 320px);
	}
	.ca-chart-card__body > :global(.ca-chart-wrap) {
		height: 100%;
	}
	.ca-chart-card__state {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--ca-space-3);
		border-radius: var(--ca-radius-lg);
		text-align: center;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-chart-card__skeleton {
		background: var(--ca-skeleton-bg, var(--ca-action-hover));
	}
	.ca-chart-card__empty {
		border: var(--ca-border-width) dashed var(--ca-text-secondary);
	}
}
</style>
