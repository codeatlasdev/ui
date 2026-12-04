<script lang="ts">
	import { Tag } from "@lucide/svelte";
	import type { Snippet } from "svelte";
	import CardChip from "./CardChip.svelte";
	import CardMeta from "./CardMeta.svelte";

	let { title, labels, meta }: { title: string; labels: string[]; meta: Snippet } = $props();
</script>

<strong class="title">{title}</strong>
<CardMeta>{@render meta()}</CardMeta>
<div class="chips">
	{#each labels as label, i (label)}
		<CardChip dot={i ? "var(--ca-semantic-warning)" : "var(--ca-semantic-info)"}>{label}</CardChip>
	{/each}
	<CardChip>
		{#snippet icon()}<Tag />{/snippet}
		Owner
	</CardChip>
</div>

<style>
	.title { display: block; font-size: var(--ca-font-size-label); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
	.chips { display: flex; flex-wrap: wrap; gap: var(--ca-space-1); }
</style>
