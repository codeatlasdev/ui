<script lang="ts">
	import { Avatar, Button, DropdownMenu, DropdownMenuItem, IconButton } from "@codeatlasdev/ui";
	import { Check, PanelRight, RotateCcw, UserRoundPlus } from "@lucide/svelte";
	import { agents, me, type Inbox } from "./store.svelte";
	import type { Agent, Conversation } from "./types";

	interface Props {
		inbox: Inbox;
		conversation: Conversation;
		info: boolean;
		oninfo: () => void;
	}
	let { inbox, conversation: c, info, oninfo }: Props = $props();
	const owner = $derived(c.assignee ? agents[c.assignee] : null);
</script>

<div class="head">
	<div class="title">
		<h2>{c.subject}</h2>
		<p>{c.customer}</p>
	</div>
	<DropdownMenu align="end">
		{#snippet triggerChild(props)}
			{#if owner}
				<!-- Named by hidden text, not a label: the initials on it are a picture of the name. -->
				<Button {...props} variant="ghost">
					<Avatar alt={owner} size="sm" decorative /><span class="ca-sr-only">Assigned to {owner}. Change</span>
				</Button>
			{:else}
				<IconButton {...props} variant="ghost" aria-label="Assign"><UserRoundPlus /></IconButton>
			{/if}
		{/snippet}
		{#each Object.entries(agents) as [id, name] (id)}
			<DropdownMenuItem onclick={() => inbox.assign(c, id as Agent)}>
				{id === me ? `${name} (you)` : name}
			</DropdownMenuItem>
		{/each}
	</DropdownMenu>
	{#if c.queue === "closed"}
		<IconButton variant="outlined" tone="neutral" aria-label="Reopen conversation" onclick={() => inbox.reopen(c)}>
			<RotateCcw />
		</IconButton>
	{:else}
		<IconButton variant="outlined" tone="neutral" aria-label="Close conversation" onclick={() => inbox.close(c)}>
			<Check />
		</IconButton>
	{/if}
	{#if info}
		<IconButton variant="ghost" aria-label="Customer and order" onclick={oninfo}><PanelRight /></IconButton>
	{/if}
</div>

<style>
	.head {
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
		width: 100%;
		min-width: 0;
	}
	.title {
		flex: 1;
		min-width: 0;
	}
	h2,
	p {
		margin: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	h2 {
		font-size: var(--ca-font-size-h6);
	}
	p {
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
	}
</style>
