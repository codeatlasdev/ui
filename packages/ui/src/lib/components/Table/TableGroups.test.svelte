<script lang="ts">
	import Table from "./Table.svelte";
	import TableGroupRow from "./TableGroupRow.svelte";

	const groups = [
		{ owner: "Maria", deals: ["Acme", "Globex"] },
		{ owner: "Ana", deals: ["Initech"] },
	];
	let open = $state<Record<string, boolean>>({ Maria: true, Ana: true });
</script>

<Table responsive="cards">
	<thead><tr><th>Deal</th><th>Owner</th></tr></thead>
	<tbody>
		{#each groups as g (g.owner)}
			<TableGroupRow colspan={2} collapsible count={g.deals.length} bind:open={open[g.owner]}>
				{#snippet label()}{g.owner}{/snippet}
			</TableGroupRow>
			{#if open[g.owner]}
				{#each g.deals as d (d)}<tr><td>{d}</td><td>{g.owner}</td></tr>{/each}
			{/if}
		{/each}
	</tbody>
</Table>
