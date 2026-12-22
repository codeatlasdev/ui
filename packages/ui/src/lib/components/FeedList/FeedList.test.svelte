<script lang="ts">
	import type { ComponentProps } from "svelte";
	import FeedList from "./FeedList.svelte";

	type Chat = { id: string; name: string };
	type Feed = ComponentProps<typeof FeedList<Chat>>;
	let {
		onselect,
		selected = $bindable(null),
		scroll,
		rootMargin,
		hasMore,
		onloadmore,
	}: Partial<Pick<Feed, "onselect" | "scroll" | "rootMargin" | "hasMore" | "onloadmore">> & {
		selected?: string | number | null;
	} = $props();
	let items = $state<Chat[]>([
		{ id: "c3", name: "Maria" },
		{ id: "c2", name: "Joao" },
		{ id: "c1", name: "Ana" },
	]);
	export function arrive(chat: Chat) {
		items = [chat, ...items];
	}
</script>

<FeedList {items} getKey={(c) => c.id} label="Conversations" selectable bind:selected {onselect} {scroll} {rootMargin} {hasMore} {onloadmore} frame={false}>
	{#snippet item(c)}<span>{c.name}</span>{/snippet}
</FeedList>
