<script lang="ts">
	import MessageRow from "./MessageRow.svelte";

	interface Props {
		compact?: boolean;
		withAvatar?: boolean;
		withReply?: boolean;
		onreplyclick?: () => void;
		reactions?: { emoji: string; count?: number; mine?: boolean }[];
		onreact?: (emoji: string, mine: boolean) => void;
		withAdd?: boolean;
		state?: "pending" | "failed";
		onretry?: () => void;
		edited?: boolean;
		highlighted?: boolean;
	}
	let { compact, withAvatar = false, withReply = false, onreplyclick, reactions, onreact, withAdd = false, state, onretry, edited, highlighted }: Props = $props();
</script>

{#snippet avatar()}<span data-avatar>A</span>{/snippet}
{#snippet reply()}Ana: see the logs{/snippet}
{#snippet add()}<button type="button">Add reaction</button>{/snippet}

<MessageRow
	author="Ana"
	time="14:32"
	datetime="2026-11-30T14:32:00-03:00"
	{compact}
	avatar={withAvatar ? avatar : undefined}
	reply={withReply ? reply : undefined}
	{onreplyclick}
	{reactions}
	{onreact}
	addReaction={withAdd ? add : undefined}
	{state}
	{onretry}
	{edited}
	{highlighted}
	data-msg="m1"
>
	Deploy is out
</MessageRow>
