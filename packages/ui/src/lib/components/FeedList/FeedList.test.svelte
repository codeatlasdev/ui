<script lang="ts">
	import FeedList from "./FeedList.svelte";

	type Chat = { id: string; name: string };
	let {
		onselect,
		selected = $bindable(null),
	}: { onselect?: (key: string | number) => void; selected?: string | number | null } = $props();
	let items = $state<Chat[]>([
		{ id: "c3", name: "Maria" },
		{ id: "c2", name: "Joao" },
		{ id: "c1", name: "Ana" },
	]);
	export function arrive(chat: Chat) {
		items = [chat, ...items];
	}
</script>

<FeedList {items} getKey={(c) => c.id} label="Conversations" selectable bind:selected {onselect} frame={false}>
	{#snippet item(c)}<span>{c.name}</span>{/snippet}
</FeedList>
