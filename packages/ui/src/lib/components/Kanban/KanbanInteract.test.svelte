<script lang="ts">
	import { untrack } from "svelte";
	import Kanban, { type KanbanColumn, type KanbanMove, type KanbanMoveMany } from "./Kanban.svelte";

	type Card = { id: string; title: string };
	let {
		moves = [],
		changes = [],
		wheelPan = undefined,
		selection = "none",
		withPeek = false,
		drop = "container",
		autoScroll = undefined,
		hrefs = false,
		edgeFade = undefined,
		controlled = undefined,
		properties = undefined,
	}: {
		moves?: (KanbanMove<Card> | KanbanMoveMany<Card>)[];
		changes?: string[][];
		wheelPan?: "native" | "horizontal";
		selection?: "none" | "multiple";
		withPeek?: boolean;
		drop?: "container" | "position";
		autoScroll?: { edge?: number; speed?: number } | false;
		hrefs?: boolean;
		edgeFade?: boolean;
		controlled?: boolean;
		properties?: Record<string, boolean>;
	} = $props();

	const cards = (n: number, p: string) => Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, title: `${p.toUpperCase()} card ${i}` }));
	let columns = $state<KanbanColumn<Card>[]>(
		untrack(() => [
			{ id: "a", label: "Alpha", items: cards(30, "a") },
			{ id: "b", label: "Beta", items: cards(3, "b") },
			{ id: "c", label: "Gamma", items: cards(2, "c") },
			{ id: "d", label: "Delta", items: cards(2, "d") },
			{ id: "e", label: "Epsilon", items: cards(2, "e") },
		])
	);
	let selected = $state(new Set<string>());

	function onmove(m: KanbanMove<Card> | KanbanMoveMany<Card>) {
		moves.push(m);
		const all = "cards" in m ? m.cards : [m.card];
		const ids = new Set(all.map((c) => c.id));
		const to = columns.find((c) => c.id === m.to.column);
		if (!to) return;
		for (const c of columns) c.items = c.items.filter((x) => !ids.has(x.id));
		to.items = [...to.items.slice(0, m.to.index), ...all, ...to.items.slice(m.to.index)];
	}
</script>

{#snippet peekBody(card: Card)}
	<p data-testid="peek">Peek: {card.title}</p>
{/snippet}

<div class="frame">
	<Kanban
		{columns}
		getId={(c) => c.id}
		{onmove}
		{wheelPan}
		{selection}
		{drop}
		{autoScroll}
		{edgeFade}
		label="Interact"
		emptyColumns="show"
		selected={controlled ? selected : undefined}
		onselectionchange={(ids) => {
			changes.push([...ids].sort());
			selected = ids;
		}}
		peek={withPeek ? peekBody : undefined}
		{properties}
		cardHref={hrefs ? (c) => `/c/${c.id}` : undefined}
	>
		{#snippet card(item, { visible })}
			<span>{item.title}</span>
			{#if visible('phone')}<span data-prop="phone">555-{item.id}</span>{/if}
			{#if visible('owner')}<span data-prop="owner">Owner</span>{/if}
		{/snippet}
	</Kanban>
</div>

<style>
	.frame { width: 100%; height: 480px; display: flex; }
</style>
