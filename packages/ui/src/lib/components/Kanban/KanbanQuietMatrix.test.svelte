<script lang="ts">
	import { untrack } from "svelte";
	import { Tag } from "@lucide/svelte";
	import CardChip from "./CardChip.svelte";
	import CardMeta from "./CardMeta.svelte";
	import Kanban, { type KanbanColumn } from "./Kanban.svelte";

	type Card = { id: string; title: string; labels: string[] };
	let { width = "1200px", density = "comfortable" }: { width?: string; density?: "comfortable" | "compact" } = $props();

	const cards = (p: string, n: number): Card[] =>
		Array.from({ length: n }, (_, i) => ({
			id: `${p}${i}`,
			title: i % 3 === 1 ? "A longer customer name that wraps to a second line" : `Customer ${i + 1}`,
			labels: i % 2 ? ["Hot", "Test"] : ["Cold"],
		}));
	let columns = $state<KanbanColumn<Card>[]>(
		untrack(() => [
			{ id: "new", label: "New", color: "var(--ca-semantic-info)", items: cards("n", 4) },
			{ id: "talk", label: "Talking", color: "var(--ca-semantic-warning)", items: cards("t", 3) },
			{ id: "won", label: "Won", color: "var(--ca-semantic-success)", items: cards("w", 2) },
			{ id: "lost", label: "Lost", color: "var(--ca-semantic-error)", items: [] },
		])
	);
</script>

<div data-testid="matrix" style:width style="height: 560px; display: flex; padding: 16px; box-sizing: border-box">
	<Kanban {columns} getId={(c) => c.id} variant="quiet" {density} label="Quiet board">
		{#snippet card(item)}
			<strong class="title">{item.title}</strong>
			<CardMeta>#{item.id} · 12 Nov</CardMeta>
			<div class="chips">
				{#each item.labels as label, i (label)}
					<CardChip dot={i ? "var(--ca-semantic-warning)" : "var(--ca-semantic-info)"}>{label}</CardChip>
				{/each}
				<CardChip>
					{#snippet icon()}<Tag />{/snippet}
					Owner
				</CardChip>
			</div>
		{/snippet}
	</Kanban>
</div>

<style>
	.title { display: block; font-size: var(--ca-font-size-label); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
	.chips { display: flex; flex-wrap: wrap; gap: var(--ca-space-1); }
</style>
