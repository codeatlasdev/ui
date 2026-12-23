<!-- What the person answering needs to know before reading: the orders and earlier contact, on one rail. -->
<script lang="ts">
	import { history } from "./history";

	let { id }: { id: string } = $props();
</script>

<ol aria-label="Before this conversation">
	{#each history[id] ?? [] as [when, what] (what)}
		<li>
			<span class="when">{when}</span>
			<span>{what}</span>
		</li>
	{/each}
</ol>

<style>
	ol {
		--relay-when: 6rem;
		--relay-node: var(--ca-space-2);
		margin: 0;
		padding: 0 0 0 var(--ca-space-4);
		border-left: var(--ca-border-width-strong) solid var(--ca-edge-separator);
		list-style: none;
		font-size: var(--ca-font-size-caption);
	}
	li {
		position: relative;
		display: grid;
		grid-template-columns: var(--relay-when) minmax(0, 1fr);
		gap: var(--ca-space-2);
		padding-block: var(--ca-space-1);
		color: var(--ca-text-secondary);
	}
	li::before {
		content: "";
		position: absolute;
		top: 50%;
		left: calc(-1 * var(--ca-space-4) - var(--ca-border-width-strong) / 2);
		width: var(--relay-node);
		height: var(--relay-node);
		translate: -50% -50%;
		border-radius: var(--ca-radius-pill);
		background: var(--ca-outline-strong);
	}
	.when {
		font-variant-numeric: tabular-nums;
	}
</style>
