<script lang="ts">
	import VirtualList from "./VirtualList.svelte";

	interface Row {
		id: number;
		h: number;
	}
	interface Props {
		exact?: boolean;
		initialSizes?: ReadonlyMap<string | number, number>;
		onsizes?: (sizes: ReadonlyMap<string | number, number>) => void;
		measureAhead?: number;
	}
	let { exact = false, initialSizes, onsizes, measureAhead }: Props = $props();
	// 400 rows from 49 to 405px: a day separator, bubbles, notes, images.
	const items: Row[] = Array.from({ length: 400 }, (_, i) => ({ id: i, h: 49 + ((i * 37) % 357) }));
	const estimate = $derived(exact ? (it: Row) => it.h : 72);
</script>

<VirtualList
	{items}
	getKey={(it) => it.id}
	estimateSize={estimate as never}
	{initialSizes}
	{onsizes}
	{...measureAhead === undefined ? {} : { measureAhead }}
	label="Conversation"
	height="600px"
	follow={false}
>
	{#snippet item(it)}<div class="probe-row" style="height:{it.h}px">Row {it.id}</div>{/snippet}
</VirtualList>
