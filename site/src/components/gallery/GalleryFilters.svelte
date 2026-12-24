<script lang="ts">
	import { Checkbox } from "@codeatlasdev/ui";
	import { FILTER_FACETS, type FilterFacet, type Filters } from "../../../../packages/ui/scripts/index-search";
	import { FACET_TITLES, valueLabel } from "./labels";

	interface Props {
		filters: Filters;
		counts: Record<FilterFacet, Record<string, number>>;
		ontoggle: (facet: FilterFacet, value: string) => void;
		/** Draws the title of the list with "Clear all" beside it, which this calls. A sheet has its own title. */
		onclear?: () => void;
		clearable?: boolean;
	}
	let { filters, counts, ontoggle, onclear, clearable = false }: Props = $props();

	/** `component` has ~200 values: it is reached through the search words, not a list. */
	const LIST_FACETS = FILTER_FACETS.filter((f) => f !== "component");
	/** A facet list shows this many values until "Show all". */
	const SHORT = 6;
	const uid = $props.id();
	let expanded = $state<Partial<Record<FilterFacet, boolean>>>({});

	/** Values of a facet that still match something, plus the chosen ones so they can be unchosen. */
	function valuesOf(facet: FilterFacet): string[] {
		return [...new Set([...Object.keys(counts[facet]), ...(filters[facet] ?? [])])].sort(
			(a, b) => (counts[facet][b] ?? 0) - (counts[facet][a] ?? 0) || a.localeCompare(b)
		);
	}
</script>

{#if onclear}
	<div class="gx__side-head">
		<span class="gx__side-title">Filters</span>
		{#if clearable}<button type="button" class="gx__clear" onclick={onclear}>Clear all</button>{/if}
	</div>
{/if}
<div class="gx-facets">
	{#each LIST_FACETS as facet (facet)}
		{@const values = valuesOf(facet)}
		{#if values.length}
			{@const all = expanded[facet] || values.length <= SHORT + 2}
			<section class="gx-facet" aria-labelledby="{uid}-{facet}">
				<h3 class="gx-facet__title" id="{uid}-{facet}">{FACET_TITLES[facet]}</h3>
				<ul class="gx-facet__list">
					{#each all ? values : values.slice(0, SHORT) as value (value)}
						<li class="gx-opt">
							<Checkbox
								label={valueLabel(facet, value)}
								checked={filters[facet]?.includes(value) ?? false}
								onchange={() => ontoggle(facet, value)}
							/>
							<span class="gx-opt__n" aria-hidden="true">{counts[facet][value] ?? 0}</span>
						</li>
					{/each}
				</ul>
				{#if values.length > SHORT + 2}
					<button
						type="button"
						class="gx-facet__more"
						aria-expanded={all}
						onclick={() => (expanded = { ...expanded, [facet]: !all })}
					>
						{all ? "Show fewer" : `Show all ${values.length}`}
					</button>
				{/if}
			</section>
		{/if}
	{/each}
</div>

<style>
	.gx__side-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.gx__side-title {
		font-weight: var(--ca-font-weight-semibold);
	}
	.gx__clear,
	.gx-facet__more {
		padding: 0;
		border: 0;
		background: none;
		color: var(--ca-brand-text);
		font: inherit;
		font-size: var(--ca-font-size-body2);
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: var(--ca-space-1);
	}
	.gx__clear:hover,
	.gx-facet__more:hover {
		text-decoration-color: currentColor;
	}
	.gx-facets {
		display: grid;
		gap: var(--ca-space-5);
		padding-block-end: var(--ca-space-6);
	}
	.gx-facet {
		display: grid;
		gap: var(--ca-space-1);
	}
	.gx-facet__title {
		margin: 0;
		font-family: var(--ca-font-sans);
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		letter-spacing: var(--ca-overline-tracking);
		text-transform: uppercase;
		color: var(--ca-text-hint);
	}
	.gx-facet__list {
		display: grid;
		gap: var(--ca-space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.gx-opt {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-2);
		min-width: 0;
	}
	/* The whole row takes the thumb, not the box and its words alone. */
	.gx-opt > :global(:first-child) {
		flex: 1;
	}
	.gx-opt__n {
		flex: none;
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-hint);
	}
	.gx-facet__more {
		justify-self: start;
		min-block-size: var(--ca-space-8);
	}
</style>
