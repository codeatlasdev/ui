<script lang="ts">
	import VirtualList from "./VirtualList.svelte";

	type Message = { id: number; text: string; day?: string };
	interface Props {
		items?: Message[];
		initialSizes?: ReadonlyMap<string | number, number>;
		onsizes?: (sizes: ReadonlyMap<string | number, number>) => void;
		/** Day separators: a divider before the first message of each `day`. */
		days?: boolean;
		onatbottomchange?: (atBottom: boolean) => void;
		anchorKey?: number;
	}
	let {
		items = Array.from({ length: 30 }, (_, i) => ({ id: i, text: `Message ${i}` })),
		initialSizes,
		onsizes,
		days = false,
		onatbottomchange,
		anchorKey,
	}: Props = $props();
	const separated = (prev: Message | undefined, next: Message) => prev?.day !== next.day;
</script>

<VirtualList
	{items}
	getKey={(m) => m.id}
	label="Messages"
	height="400px"
	{initialSizes}
	{onsizes}
	{onatbottomchange}
	{anchorKey}
	separated={days ? separated : undefined}
>
	{#snippet item(m)}<p>{m.text}</p>{/snippet}
	{#snippet separator(_prev, next)}<span>{next.day}</span>{/snippet}
</VirtualList>
