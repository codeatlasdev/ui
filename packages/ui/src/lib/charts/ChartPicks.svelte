<script lang="ts">
	// ─── ChartPicks — internal: the keyboard and screen reader path to `onselect` (#2379) ──────────────
	// A canvas has nothing to focus: one button per datum, one tab stop, the focused one shown over the chart.
	import { charts } from "../i18n/groups/charts.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import { rovingFocus } from "../primitives/roving.js";

	interface Props {
		items: { label: string; select: () => void }[];
	}
	let { items }: Props = $props();
	const msg = useMessages(charts);
</script>

<ul class="ca-x-chart-picks" aria-label={msg().charts.select} {@attach (el) => rovingFocus(el, { selector: "button", orientation: "both" })}>
	{#each items as item, i (i)}
		<li><button type="button" onclick={item.select}>{item.label}</button></li>
	{/each}
</ul>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-x-chart-picks {
		position: absolute;
		inset-inline: 0;
		inset-block-end: var(--ca-space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ca-x-chart-picks button {
		position: absolute;
		inset-block-end: 0;
		inset-inline-start: 50%;
		translate: -50%;
		white-space: nowrap;
		/* Unseen until focused, and never in the way of a click on the chart. */
		opacity: 0;
		pointer-events: none;
		padding: var(--ca-space-1) var(--ca-space-3);
		font: inherit;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-primary);
		background: var(--ca-surface-overlay);
		border: var(--ca-border-width) solid var(--ca-outline-strong);
		border-radius: var(--ca-radius-md);
	}
	.ca-x-chart-picks button:focus-visible {
		opacity: 1;
		pointer-events: auto;
	}
}
</style>
