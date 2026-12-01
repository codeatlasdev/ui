<script lang="ts">
	import { untrack } from "svelte";
	import Kanban, { type KanbanColumn, type KanbanMove } from "./Kanban.svelte";

	type Card = { id: string; title: string };
	let {
		moves = [],
		collapses = [],
		adds = [],
		emptyColumns = undefined,
		many = false,
		compact = undefined,
		withEmpty = false,
		limit = undefined,
		controlled = false,
		oncollapse = true,
		reversed = false,
		summaries = false,
		shownSummary = [],
	}: {
		moves?: KanbanMove<Card>[];
		collapses?: [string, boolean][];
		adds?: string[];
		emptyColumns?: "show" | "collapse" | "hide";
		many?: boolean;
		compact?: boolean;
		withEmpty?: boolean;
		limit?: number;
		controlled?: boolean;
		oncollapse?: boolean;
		reversed?: boolean;
		summaries?: boolean;
		shownSummary?: [string, boolean][];
	} = $props();

	const make = (): KanbanColumn<Card>[] =>
		many
			? Array.from({ length: 24 }, (_, i) => ({
					id: `s${i}`,
					label: `Stage ${i}`,
					items: i === 0 ? [{ id: "a", title: "Ana" }, { id: "b", title: "Bia" }] : i === 1 ? [{ id: "c", title: "Caio" }] : [],
				}))
			: [
					{ id: "new", label: "New", items: [{ id: "c1", title: "Ana Souza" }, { id: "c2", title: "Bruno Lima" }], limit },
					{ id: "talk", label: "Talking", items: [{ id: "c4", title: "Diego Reis" }] },
					{ id: "won", label: "Won", items: [] },
					{ id: "lost", label: "Lost", items: [] },
				];
	let columns = $state<KanbanColumn<Card>[]>(untrack(() => (reversed ? make().reverse() : make())));

	function onmove(m: KanbanMove<Card>) {
		moves.push(m);
		const from = columns.find((c) => c.id === m.from.column);
		const to = columns.find((c) => c.id === m.to.column);
		if (!from || !to) return;
		from.items = from.items.filter((c) => c.id !== m.card.id);
		to.items = [...to.items, m.card];
	}
	function onchange(id: string, collapsed: boolean) {
		collapses.push([id, collapsed]);
		if (controlled) {
			const c = columns.find((x) => x.id === id);
			if (c) c.collapsed = collapsed;
		}
	}
</script>

{#snippet sum(column: KanbanColumn<Card>)}
	<span>R$ {column.items.length * 100}</span>
{/snippet}
{#snippet empty(column: KanbanColumn<Card>, state: { dragging: boolean })}
	<span>Nothing in {column.label}{state.dragging ? " (drag)" : ""}</span>
{/snippet}

<div class="frame">
	<Kanban {columns} getId={(c) => c.id} {onmove} {emptyColumns} {compact} label="Leads" oncollapsechange={oncollapse ? onchange : undefined} onadd={(id) => adds.push(id)} empty={withEmpty ? empty : undefined} summary={summaries ? sum : undefined} onsummarychange={summaries ? (id, on) => shownSummary.push([id, on]) : undefined}>
		{#snippet card(item)}
			<span>{item.title}</span>
		{/snippet}
	</Kanban>
</div>

<style>
	.frame { width: 100%; height: 480px; display: flex; }
</style>
