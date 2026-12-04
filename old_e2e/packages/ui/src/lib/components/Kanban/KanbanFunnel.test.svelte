<script lang="ts">
	import Kanban, { type KanbanColumn } from "./Kanban.svelte";

	type Card = { id: string; title: string };
	let { value = undefined, onvaluechange = undefined }: { value?: string; onvaluechange?: (id: string) => void } = $props();
	const cards = (n: number, p: string): Card[] => Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, title: `Deal ${p}${i}` }));
	// A 7-stage funnel with the 1st, 3rd, 4th and 7th stages empty and long stage names.
	const columns: KanbanColumn<Card>[] = [
		{ id: "inbound", label: "Inbound lead intake stage", items: [] },
		{ id: "qualified", label: "Qualified opportunities", items: cards(3, "q") },
		{ id: "demo", label: "Demo scheduled with client", items: [] },
		{ id: "proposal", label: "Proposal under review", items: [] },
		{ id: "negotiation", label: "Contract negotiation", items: cards(2, "n") },
		{ id: "won", label: "Won and onboarding", items: cards(1, "w") },
		{ id: "lost", label: "Lost or disqualified", items: [] },
	];
</script>

<div class="frame">
	<Kanban {columns} getId={(c) => c.id} compact {value} {onvaluechange}>
		{#snippet card(c)}<span>{c.title}</span>{/snippet}
	</Kanban>
</div>

<style>
	.frame { height: 700px; display: flex; flex-direction: column; }
</style>
