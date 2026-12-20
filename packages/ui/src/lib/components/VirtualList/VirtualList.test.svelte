<script lang="ts">
	import VirtualList from "./VirtualList.svelte";

	interface Props {
		initialSizes?: ReadonlyMap<string | number, number>;
		onsizes?: (sizes: ReadonlyMap<string | number, number>) => void;
	}
	let { initialSizes, onsizes }: Props = $props();
	const items = Array.from({ length: 30 }, (_, i) => ({ id: i, text: `Message ${i}` }));
</script>

<VirtualList {items} getKey={(m) => m.id} label="Messages" height="400px" {initialSizes} {onsizes}>
	{#snippet item(m)}<p>{m.text}</p>{/snippet}
</VirtualList>
