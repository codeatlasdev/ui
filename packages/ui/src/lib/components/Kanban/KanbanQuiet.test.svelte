<script lang="ts">
	import { untrack } from "svelte";
	import { Tag } from "@lucide/svelte";
	import CardChip from "./CardChip.svelte";
	import CardMeta from "./CardMeta.svelte";
	import Kanban, { type KanbanColumn } from "./Kanban.svelte";

	type Card = { id: string; title: string; meta: string; labels: string[]; count?: number };
	let {
		variant = "quiet",
		density = undefined,
		moveVisibility = undefined,
		count = 12,
		height = 480,
		width = "100%",
		picked = [],
	}: {
		variant?: "card" | "flat" | "quiet";
		density?: "comfortable" | "compact";
		moveVisibility?: "always" | "hover";
		count?: number;
		height?: number;
		width?: string;
		/** Card ids shown as selected (turns on multiple selection). */
		picked?: string[];
	} = $props();

	const titles = [
		"Ana",
		"A fairly long customer name that needs more than one line to fit",
		"Unbrokenlongnamewithoutanyspacesatallsoitcannotwrapnormally0123456789",
		"Carla Dias",
	];
	const make = (p: string, n: number): Card[] =>
		Array.from({ length: n }, (_, i) => ({
			id: `${p}${i}`,
			title: titles[i % titles.length],
			meta: `#${1000 + i} · 12 Nov`,
			labels: i % 2 ? ["Hot", "Test"] : ["Cold"],
		}));
	let columns = $state<KanbanColumn<Card>[]>(
		untrack(() => [
			{ id: "new", label: "New", color: "var(--ca-semantic-info)", items: make("n", count) },
			{ id: "talk", label: "Talking", color: "var(--ca-semantic-warning)", items: make("t", 3) },
			{ id: "won", label: "Won", color: "var(--ca-semantic-success)", items: make("w", 2) },
		])
	);
</script>

<div class="frame" style:height="{height}px" style:width>
	<Kanban {columns} getId={(c) => c.id} {variant} {density} {moveVisibility} emptyColumns="show" label="Quiet" selection={picked.length ? "multiple" : "none"} selected={picked.length ? new Set(picked) : undefined}>
		{#snippet card(item)}
			<strong class="title">{item.title}</strong>
			<CardMeta><span>{item.meta}</span></CardMeta>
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
	.frame { display: flex; }
	.title { display: block; font-size: var(--ca-font-size-label); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
	.chips { display: flex; flex-wrap: wrap; gap: var(--ca-space-1); }
</style>
