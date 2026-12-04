<script lang="ts">
	// The Kanban parts that draw their own focus edge or sit under `all: unset` (#1464), mounted for real, so
	// focus-ring.svelte.test.ts can compare the computed ring with a baseline.
	import Kanban, { type KanbanColumn, type KanbanRow } from "../components/Kanban/Kanban.svelte";

	let { part }: { part: "board" | "hidden" | "phone" } = $props();
	type Card = { id: string; title: string; row: string };
	const mk = (id: string, row: string): Card => ({ id, title: `Card ${id}`, row });
	let columns = $state<KanbanColumn<Card>[]>([
		{ id: "new", label: "New", items: [mk("a", "ana"), mk("b", "bruno")] },
		{ id: "talk", label: "Talking", items: [mk("c", "ana")] },
		{ id: "won", label: "Won", items: [] },
		{ id: "lost", label: "Lost", items: [] },
		{ id: "later", label: "Later", items: [] },
		{ id: "off", label: "Off", items: [], hidden: true },
	]);
	const cols = $derived(
		columns.map((c) => ({ ...c, total: c.id === "new" ? 42 : c.items.length, hasMore: c.id === "new" })),
	);
	const rows: KanbanRow[] = [
		{ id: "ana", label: "Ana" },
		{ id: "bruno", label: "Bruno" },
	];
	let chosen = $state(new Set(["a"]));
</script>

<div style="width:100%;height:560px;display:flex">
	{#if part === "board"}
		<Kanban
			columns={cols}
			getId={(c) => c.id}
			label="Leads"
			dragHandle="always"
			emptyColumns="collapse"
			selection="multiple"
			selected={chosen}
			onselectionchange={(s) => (chosen = s)}
			onadd={() => {}}
			oncollapsechange={() => {}}
			onsummarychange={() => {}}
			cardHref={(c) => `/lead/${c.id}`}
		>
			{#snippet card(item)}<span>{item.title}</span>{/snippet}
			{#snippet summary(column)}<span>{column.items.length}</span>{/snippet}
		</Kanban>
	{:else if part === "hidden"}
		<Kanban columns={cols} getId={(c) => c.id} label="Leads" emptyColumns="hide">
			{#snippet card(item)}<span>{item.title}</span>{/snippet}
		</Kanban>
	{:else}
		<Kanban
			columns={cols}
			getId={(c) => c.id}
			label="Leads"
			compact
			selection="multiple"
			{rows}
			getRow={(c) => c.row}
		>
			{#snippet card(item)}<span>{item.title}</span>{/snippet}
		</Kanban>
	{/if}
</div>
