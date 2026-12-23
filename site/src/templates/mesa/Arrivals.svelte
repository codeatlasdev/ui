<!-- The door: who is due, in order, and a walk-in that finds its table. -->
<script lang="ts">
	import { Button, EmptyState, NumberField } from "@codeatlasdev/ui";
	import type { Floor } from "./floor.svelte";
	import { fits } from "./seating";

	let { floor, onchoose }: { floor: Floor; onchoose: () => void } = $props();
	let size = $state<number | null>(2);
	let error = $state("");

	function walkIn(event: SubmitEvent) {
		event.preventDefault();
		if (!size || size < 1) return void (error = "How many are they?");
		const party = { name: "Walk-in", guests: size };
		if (!fits(floor.tables, party).length) return void (error = `No free table for ${size}. Offer the bar.`);
		error = "";
		floor.choose(party);
		onchoose();
	}
</script>

<form onsubmit={walkIn} novalidate>
	<h2>Walk-in</h2>
	<div class="ask">
		<NumberField label="Guests" bind:value={size} min={1} max={12} error={error || undefined} />
		<Button type="submit">Find a table</Button>
	</div>
</form>

<h2>Due tonight</h2>
<ol>
	{#each floor.arrivals as a (a.id)}
		<li class={{ chosen: floor.party?.id === a.id }}>
			<time>{a.time}</time>
			<div>
				<strong>{a.name}</strong>
				<span>{a.guests} guests{a.table ? `, table ${a.table}` : ""}</span>
				{#if a.note}<span class="note">{a.note}</span>{/if}
			</div>
			<Button
				variant="outlined"
				aria-label="Seat {a.name}"
				onclick={() => {
					floor.choose(a);
					onchoose();
				}}
			>
				Seat
			</Button>
		</li>
	{:else}
		<li><EmptyState scene="calendar" title="Everyone is in" description="No more bookings tonight." bare /></li>
	{/each}
</ol>

<style>
	h2 {
		margin: 0 0 var(--ca-space-3);
		font-size: var(--ca-font-size-h4);
	}
	form {
		margin-bottom: var(--ca-space-7);
	}
	.ask {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
		gap: var(--ca-space-3);
	}
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		padding: var(--ca-space-3);
		border-radius: var(--ca-radius-md);
	}
	li:only-child {
		justify-content: center;
	}
	.chosen {
		background: var(--ca-action-selected);
	}
	time {
		font-size: var(--ca-font-size-h4);
		font-variant-numeric: tabular-nums;
	}
	div:not(.ask) {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	span {
		color: var(--ca-text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.note {
		font-style: italic;
	}
</style>
