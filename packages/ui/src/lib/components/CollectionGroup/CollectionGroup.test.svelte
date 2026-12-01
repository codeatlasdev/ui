<script lang="ts">
	import CollectionGroup from "./CollectionGroup.svelte";

	interface Queue {
		id: string;
		name: string;
		people: string[];
	}
	let {
		queues,
		href,
		onselect,
		width = "960px",
	}: {
		queues: Queue[];
		href?: (q: Queue) => string | undefined;
		onselect?: (q: Queue) => void;
		width?: string;
	} = $props();
</script>

<div class="grid" style:width>
	<CollectionGroup items={queues} count={(q) => q.people.length} name={(q) => q.name} {href} {onselect}>
		{#snippet card(q: Queue)}
			<section class="card" aria-label={q.name} data-testid="card">
				<h3>{q.name}</h3>
				<ul>
					{#each q.people as p (p)}<li>{p}</li>{/each}
				</ul>
			</section>
		{/snippet}
	</CollectionGroup>
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: var(--ca-space-3);
	}
	.card {
		padding: var(--ca-space-4);
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-md);
	}
	h3 {
		margin: 0 0 var(--ca-space-2);
	}
	ul {
		margin: 0;
		padding-inline-start: var(--ca-space-4);
	}
</style>
