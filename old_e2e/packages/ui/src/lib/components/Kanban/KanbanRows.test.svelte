<script lang="ts">
	import { untrack } from "svelte";
	import Kanban, { type KanbanColumn, type KanbanMove, type KanbanMoveMany, type KanbanRow } from "./Kanban.svelte";

	type Card = { id: string; title: string; row: string };
	let {
		moves = [],
		collapses = [],
		emptyRows = undefined,
		compact = undefined,
		drop = "container",
		controlledRow = undefined,
		emptyColumns = "show",
		withHeader = false,
		height = 520,
	}: {
		moves?: (KanbanMove<Card> | KanbanMoveMany<Card>)[];
		collapses?: [string, boolean][];
		emptyRows?: "show" | "collapse" | "hide";
		compact?: boolean;
		drop?: "container" | "position";
		controlledRow?: boolean;
		emptyColumns?: "show" | "collapse" | "hide";
		withHeader?: boolean;
		height?: number;
	} = $props();

	const card = (id: string, row: string): Card => ({ id, title: `Card ${id}`, row });
	let columns = $state<KanbanColumn<Card>[]>(
		untrack(() => [
			{
				id: "new",
				label: "New",
				items: [...Array.from({ length: 6 }, (_, i) => card(`a${i}`, "ana")), card("b0", "bruno"), card("b1", "bruno")],
			},
			{ id: "talk", label: "Talking", items: [card("a10", "ana"), card("b10", "bruno")] },
			{ id: "won", label: "Won", items: [card("a20", "ana")] },
			{ id: "lost", label: "Lost", items: [] },
		])
	);
	let rows = $state<KanbanRow[]>(
		untrack(() => [
			{ id: "ana", label: "Ana", status: "var(--ca-semantic-info)" },
			{ id: "bruno", label: "Bruno" },
			{ id: "carla", label: "Carla" },
		])
	);

	function onmove(m: KanbanMove<Card> | KanbanMoveMany<Card>) {
		moves.push(m);
		const all = "cards" in m ? m.cards : [m.card];
		const ids = new Set(all.map((c) => c.id));
		const to = columns.find((c) => c.id === m.to.column);
		if (!to) return;
		for (const c of columns) c.items = c.items.filter((x) => !ids.has(x.id));
		to.items = [...to.items, ...all.map((c) => ({ ...c, row: m.to.row ?? c.row }))];
	}
</script>

{#snippet rowName(row: KanbanRow)}
	<em data-testid="rowname-{row.id}">{row.label.toUpperCase()}</em>
{/snippet}

<div class="frame" style:height="{height}px">
	<Kanban
		{columns}
		{rows}
		getId={(c) => c.id}
		getRow={(c) => c.row}
		{onmove}
		{emptyRows}
		{emptyColumns}
		{compact}
		{drop}
		label="Rows"
		onrowcollapse={(id, collapsed) => {
			collapses.push([id, collapsed]);
			if (controlledRow) {
				const r = rows.find((x) => x.id === id);
				if (r) r.collapsed = collapsed;
			}
		}}
		rowHeader={withHeader ? rowName : undefined}
	>
		{#snippet card(item)}
			<span>{item.title}</span>
		{/snippet}
	</Kanban>
</div>

<style>
	.frame { width: 100%; display: flex; }
</style>
