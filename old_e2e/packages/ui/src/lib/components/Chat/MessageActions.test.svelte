<script lang="ts">
	import MessageBubble from "../MessageBubble/MessageBubble.svelte";
	import MessageRow from "./MessageRow.svelte";

	interface Props {
		kind: "bubble" | "row";
		onreply?: () => void;
		compact?: boolean;
		withActions?: boolean;
	}
	let { kind, onreply, compact = false, withActions = true }: Props = $props();
</script>

{#snippet actions()}
	<button type="button" onclick={onreply}>Reply</button>
	<button type="button">More</button>
{/snippet}

<div style="padding: 40px; inline-size: 420px">
	{#if kind === "bubble"}
		<MessageBubble direction="in" sender="Ana" time="14:32" actions={withActions ? actions : undefined}>
			Deploy is out
		</MessageBubble>
	{:else}
		<MessageRow author="Ana" time="14:32" {compact} actions={withActions ? actions : undefined}>Deploy is out</MessageRow>
	{/if}
</div>
