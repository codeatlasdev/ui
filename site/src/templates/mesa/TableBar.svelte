<!-- What the floor is being asked right now: seat this party, or act on this table. -->
<script lang="ts">
	import { Button } from "@codeatlasdev/ui";
	import type { Floor } from "./floor.svelte";
	import { fits, stateLabel } from "./seating";

	let { floor }: { floor: Floor } = $props();
	const party = $derived(floor.party);
	const table = $derived(floor.selected);
	const best = $derived(party ? fits(floor.tables, party)[0] : undefined);
</script>

<div class="bar" aria-live="polite">
	{#if party}
		<p>
			<strong>{party.name}, {party.guests} guests.</strong>
			{best ? `Best fit is table ${best.id} (${best.seats} seats). Tap a lit table.` : "No free table holds this party yet."}
		</p>
		{#if best}<Button onclick={() => floor.seat(best)}>Seat at {best.id}</Button>{/if}
		<Button variant="outlined" tone="neutral" onclick={() => floor.choose(null)}>Cancel</Button>
	{:else if table}
		<p>
			<strong>Table {table.id}.</strong>
			{stateLabel[table.state]}{table.party ? `: ${table.party}, ${table.guests} guests` : `, ${table.seats} seats`}
		</p>
		{#if table.state === "seated"}<Button onclick={() => floor.askBill(table)}>Bill asked</Button>{/if}
		{#if table.state === "bill"}<Button onclick={() => floor.clear(table)}>Paid, clear table</Button>{/if}
		<Button variant="outlined" tone="neutral" onclick={() => floor.select(null)}>Done</Button>
	{:else}
		<p>Tap a table, or pick a party at the door.</p>
	{/if}
</div>

<style>
	.bar {
		--mesa-bar: 4.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ca-space-3);
		min-height: var(--mesa-bar);
		padding: var(--ca-space-3) var(--ca-space-4);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-sunken);
	}
	p {
		flex: 1 1 14rem;
		margin: 0;
	}
</style>
