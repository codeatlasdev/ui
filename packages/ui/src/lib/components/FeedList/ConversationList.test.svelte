<script lang="ts">
	import ConversationItem from "../ConversationItem/ConversationItem.svelte";
	import FeedList from "./FeedList.svelte";

	let { selectable = true, onselect }: { selectable?: boolean; onselect?: (key: string | number) => void } = $props();
	const chats = [
		{ id: "c3", name: "Maria Souza", initials: "MS" },
		{ id: "c2", name: "Joao Lima", initials: "JL" },
		{ id: "c1", name: "Ana Reis", initials: "★" },
	];
</script>

<FeedList items={chats} getKey={(c) => c.id} label="Conversations" {selectable} selected="c2" {onselect} height="100%" style="color: red">
	{#snippet item(c)}
		<ConversationItem title={c.name} time="14:32" preview="See you" unread={2} active={c.id === "c2"}>
			{#snippet avatar()}<span>{c.initials}</span>{/snippet}
		</ConversationItem>
	{/snippet}
</FeedList>
