<script lang="ts">
	import BlockRenderer from "./BlockRenderer.svelte";
	import type { Block } from "./blocks.js";

	let { blocks, headingStart }: { blocks: Block[]; headingStart?: 2 | 3 | 4 | 5 } = $props();
</script>

<BlockRenderer {blocks} {headingStart}>
	{#snippet fallback(b)}<p data-testid="fallback">custom {b.type}</p>{/snippet}
</BlockRenderer>
