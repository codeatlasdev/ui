<!-- The legend and the count in one: each state drawn as it appears on the plan. -->
<script lang="ts">
	import type { Table, TableState } from "./data";
	import { stateLabel } from "./seating";

	let { tables }: { tables: Table[] } = $props();
	const states: TableState[] = ["free", "seated", "bill", "reserved"];
	const count = (s: TableState) => tables.filter((t) => t.state === s).length;
	const covers = $derived(tables.reduce((sum, t) => sum + (t.since === undefined ? 0 : (t.guests ?? 0)), 0));
	const freeSeats = $derived(tables.reduce((sum, t) => sum + (t.state === "free" ? t.seats : 0), 0));
</script>

<h1>{covers} guests in, {freeSeats} seats free</h1>
<ul aria-label="Tables by state">
	{#each states as s (s)}
		<li><span class="swatch {s}"></span><strong>{count(s)}</strong> {stateLabel[s]}</li>
	{/each}
</ul>

<style>
	h1 {
		margin: 0;
		font-size: var(--ca-font-size-h2);
		font-variant-numeric: tabular-nums;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-1) var(--ca-space-4);
		margin: 0;
		padding: 0;
		list-style: none;
		font-variant-numeric: tabular-nums;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
	}
	.swatch {
		--mesa-swatch: var(--ca-space-4);
		width: var(--mesa-swatch);
		height: var(--mesa-swatch);
		background: var(--ca-action-selected);
		border-radius: var(--ca-radius-xs);
	}
	.seated {
		background: var(--ca-brand-fill);
	}
	.bill {
		background: var(--ca-semantic-warning);
	}
	.reserved {
		border: var(--ca-border-width) dashed var(--ca-brand-main);
		background: color-mix(in oklab, var(--ca-brand-main) 14%, var(--ca-surface-raised));
	}
</style>
