<!-- The queue: how long people have waited against the four-hour promise, then who. -->
<script lang="ts">
	import { Avatar, Badge, ConversationItem, EmptyState, SegmentedControl } from "@codeatlasdev/ui";
	import WaitTrack from "./WaitTrack.svelte";
	import { PROMISE, agents, firstName, me, span, type Inbox } from "./store.svelte";
	import type { Queue } from "./types";

	let { inbox, selected = $bindable() }: { inbox: Inbox; selected: string | null } = $props();
	let queue = $state<Queue>("us");
	const rows = $derived(inbox.in(queue));
	const waiting = $derived(inbox.in("us"));
	const oldest = $derived(waiting[0]);
	const tabs = $derived([
		{ value: "us" as const, label: `Our turn ${waiting.length}` },
		{ value: "them" as const, label: `Theirs ${inbox.in("them").length}` },
		{ value: "closed" as const, label: `Closed ${inbox.in("closed").length}` },
	]);
</script>

<div class="list">
	<div class="head">
		<h1>{waiting.length === 1 ? "1 person is waiting" : `${waiting.length} people are waiting`}</h1>
		<p>
			{oldest
				? `${firstName(oldest.customer)} has waited longest: ${span(oldest.waited)} of the 4 h we promise.`
				: "Nobody is waiting on a reply."}
		</p>
		<WaitTrack {waiting} />
		<SegmentedControl bind:value={queue} items={tabs} fullWidth aria-label="Queue" />
	</div>
	{#each rows as c (c.id)}
		<ConversationItem
			title={c.customer}
			preview={c.subject}
			time={c.queue === "us" ? span(c.waited) : c.time}
			active={selected === c.id}
			onclick={() => (selected = c.id)}
		>
			{#snippet avatar()}<Avatar alt={c.customer} decorative />{/snippet}
			{#snippet meta()}
				{#if c.queue === "us" && c.waited > PROMISE * 0.75}
					<Badge tone="warning" subtle>Due in {span(PROMISE - c.waited)}</Badge>
				{/if}
				<Badge tone={c.assignee ? "neutral" : "brand"} subtle>
					{c.assignee === me ? "You" : c.assignee ? firstName(agents[c.assignee]) : "Unassigned"}
				</Badge>
			{/snippet}
		</ConversationItem>
	{:else}
		<EmptyState
			scene="inbox"
			title={queue === "us" ? "All caught up" : "Nothing here"}
			description={queue === "us" ? "Every customer has an answer." : "Conversations move here as you work."}
		/>
	{/each}
</div>

<style>
	.list {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-1);
		padding: var(--ca-space-3);
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
		padding: var(--ca-space-2) var(--ca-space-1) var(--ca-space-2);
	}
	h1 {
		margin: 0;
		font-size: var(--ca-font-size-h3);
		letter-spacing: var(--ca-heading-tracking);
		line-height: var(--ca-display-leading);
	}
	p {
		margin: 0;
		color: var(--ca-text-secondary);
	}
</style>
