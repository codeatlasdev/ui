<script lang="ts">
	import { Button, MessageBubble } from "@codeatlasdev/ui";
	import { Lock } from "@lucide/svelte";
	import Before from "./Before.svelte";
	import Composer from "./Composer.svelte";
	import { agents, me, type Inbox } from "./store.svelte";
	import type { Conversation } from "./types";

	let { inbox, conversation: c }: { inbox: Inbox; conversation: Conversation } = $props();

	/** Opens on the last message, and stays there while the keyboard or a new message changes the room. */
	const latest = (el: HTMLElement) => {
		const pane = el.parentElement as HTMLElement;
		let atEnd = true;
		const settle = () => {
			if (atEnd) pane.scrollTop = pane.scrollHeight;
		};
		const onscroll = () => {
			atEnd = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 48;
		};
		const room = new ResizeObserver(settle);
		room.observe(pane);
		room.observe(el);
		pane.addEventListener("scroll", onscroll, { passive: true });
		return () => {
			room.disconnect();
			pane.removeEventListener("scroll", onscroll);
		};
	};

	/** Keeps what was just written in view, above the composer. */
	const reveal = (el: HTMLElement) => {
		if (el.dataset.new === "true") el.scrollIntoView({ block: "nearest" });
	};
</script>

<div class="thread" {@attach latest}>
	<div class="before">
		<Before id={c.id} />
		<p class="day">{c.messages[0]?.time.includes("Dec") ? c.messages[0].time : "Today, 23 December"}</p>
	</div>
	<ol aria-label="Messages" aria-live="polite">
		{#each c.messages as m (m.id)}
			<li data-new={m.id.includes("new")} {@attach reveal}>
				{#if m.kind === "event"}
					<p class="event">{m.text} · {m.time}</p>
				{:else if m.kind === "note"}
					<div class="note">
						<p class="by"><Lock aria-hidden="true" /> Note from {m.by}, only your team sees it · {m.time}</p>
						<p>{m.text}</p>
					</div>
				{:else}
					<MessageBubble
						direction={m.kind}
						sender={m.kind === "in" ? m.by : undefined}
						time={m.time}
						status={m.kind === "out" && m.by === agents[me] ? "sent" : undefined}
					>
						{m.text}
					</MessageBubble>
				{/if}
			</li>
		{/each}
	</ol>
	{#if c.queue === "closed"}
		<div class="relay-dock closed">
			<span>This conversation is closed.</span>
			<Button variant="outlined" tone="neutral" onclick={() => inbox.reopen(c)}>Reopen</Button>
		</div>
	{:else}
		<div class="relay-dock"><Composer {inbox} conversation={c} /></div>
	{/if}
</div>

<style>
	.thread {
		display: flex;
		flex-direction: column;
		min-height: 100%;
	}
	.before {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
		padding: var(--ca-space-4) var(--ca-space-4) 0;
	}
	.day {
		margin: 0;
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		text-align: center;
	}
	ol {
		display: flex;
		flex: 1;
		flex-direction: column;
		/* A short chat sits on the reply box, as chats do; the room above it is the past. */
		justify-content: flex-end;
		gap: var(--ca-space-3);
		margin: 0;
		padding: var(--ca-space-4);
		list-style: none;
	}
	li {
		scroll-margin-bottom: 14rem;
	}
	.event {
		margin: 0;
		color: var(--ca-text-hint);
		font-size: var(--ca-font-size-caption);
		text-align: center;
	}
	.note {
		padding: var(--ca-space-3) var(--ca-space-4);
		border-radius: var(--ca-radius-md);
		background: var(--ca-semantic-warning-muted);
		color: var(--ca-semantic-warning-fg);
	}
	.note p {
		margin: 0;
	}
	.by {
		--relay-lock: 0.875rem;
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
	}
	.by :global(svg) {
		flex: none;
		width: var(--relay-lock);
		height: var(--relay-lock);
	}
	.relay-dock {
		position: sticky;
		bottom: 0;
		padding: var(--ca-space-3) var(--ca-space-4);
		background: var(--ca-surface-base);
	}
	.closed {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-3);
		color: var(--ca-text-secondary);
	}
</style>
