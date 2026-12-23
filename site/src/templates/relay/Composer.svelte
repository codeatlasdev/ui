<script lang="ts">
	import { DropdownMenu, DropdownMenuItem, IconButton, MessageComposer, SegmentedControl } from "@codeatlasdev/ui";
	import { Zap } from "@lucide/svelte";
	import { savedReplies } from "./replies";
	import { firstName, type Inbox } from "./store.svelte";
	import type { Conversation } from "./types";

	let { inbox, conversation: c }: { inbox: Inbox; conversation: Conversation } = $props();
	let tone = $state<"reply" | "note">("reply");
	const first = $derived(firstName(c.customer));
	const tones = [
		{ value: "reply" as const, label: "Reply" },
		{ value: "note" as const, label: "Internal note" },
	];

	function send(text: string) {
		if (tone === "note") inbox.note(c, text);
		else inbox.reply(c, text);
		inbox.drafts[c.id] = "";
	}
</script>

<div class="composer">
	<div class="kind">
		<SegmentedControl bind:value={tone} items={tones} size="sm" aria-label="Kind of message" />
	</div>
	<MessageComposer
		bind:value={() => inbox.drafts[c.id] ?? "", (v) => (inbox.drafts[c.id] = v)}
		{tone}
		onsend={send}
		sendOn="mod-enter"
		maxRows={6}
		keyboardAware={false}
		label={tone === "note" ? "Internal note" : `Reply to ${first}`}
		placeholder={tone === "note" ? "A note for your team" : `Reply to ${first}`}
	>
		{#snippet leading()}
			<DropdownMenu side="top">
				{#snippet triggerChild(props)}
					<IconButton {...props} variant="ghost" aria-label="Saved replies"><Zap /></IconButton>
				{/snippet}
				{#each savedReplies as s (s.label)}
					<DropdownMenuItem
						onclick={() => {
							tone = "reply";
							inbox.drafts[c.id] = s.text(first);
						}}
					>
						{s.label}
					</DropdownMenuItem>
				{/each}
			</DropdownMenu>
		{/snippet}
	</MessageComposer>
</div>

<style>
	.composer {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-2);
	}
	.kind {
		align-self: flex-start;
	}
</style>
