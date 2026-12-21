<script lang="ts">
	import VirtualList from "./VirtualList.svelte";

	let { count = 100_000 }: { count?: number } = $props();
	const lines = $derived(Array.from({ length: count }, (_, i) => `line ${i + 1}`));
	let scroller = $state<HTMLElement | null>(null);
	export const getScroller = () => scroller;
</script>

<VirtualList
	items={lines}
	getKey={(_, i) => i}
	variant="plain"
	follow={false}
	estimateSize={18}
	height="400px"
	bind:scroller
>
	{#snippet header()}<div data-testid="head">Build log</div>{/snippet}
	{#snippet item(line)}<code>{line}</code>{/snippet}
	{#snippet footer()}<div data-testid="foot">end of log</div>{/snippet}
</VirtualList>
