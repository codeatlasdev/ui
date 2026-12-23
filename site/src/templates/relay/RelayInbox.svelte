<script lang="ts">
	import { Avatar, MasterDetail, ThemeToggle, Toaster } from "@codeatlasdev/ui";
	import ConversationList from "./ConversationList.svelte";
	import CustomerPanel from "./CustomerPanel.svelte";
	import Mark from "./Mark.svelte";
	import Thread from "./Thread.svelte";
	import ThreadHeader from "./ThreadHeader.svelte";
	import { agents, createInbox } from "./store.svelte";

	const inbox = createInbox();
	let selected = $state<string | null>(null);
	let mode = $state<"three" | "two" | "one">("two");
	let asideOpen = $state<boolean | undefined>(undefined);
	const current = $derived(inbox.list.find((c) => c.id === selected));

	function measured(next: "three" | "two" | "one") {
		asideOpen = undefined;
		if (next !== "one") selected ??= inbox.in("us")[0]?.id ?? null;
	}
</script>

<div class="relay">
	<header>
		<Mark />
		<strong>Relay</strong>
		<span class="shop">Northbound Bags</span>
		<div class="relay-end">
			<span class="relay-team">
				{#each Object.values(agents) as name (name)}<Avatar alt={name} size="sm" status="online" />{/each}
			</span>
			<ThemeToggle />
		</div>
	</header>
	<main id="main">
		<MasterDetail
			bind:selected
			bind:mode
			bind:asideOpen
			onmodechange={measured}
			breakpoint="expanded"
			listWidth="23rem"
			asideWidth="20rem"
			detailMin="26rem"
			masterLabel="Conversations"
			asideTitle="Customer and order"
			detailTitle={current?.customer ?? ""}
		>
			{#snippet master()}<ConversationList {inbox} bind:selected />{/snippet}
			{#snippet detailHeader()}
				{#if current}
					<ThreadHeader {inbox} conversation={current} info={mode !== "three"} oninfo={() => (asideOpen = true)} />
				{/if}
			{/snippet}
			{#snippet detail()}
				{#if current}{#key current.id}<Thread {inbox} conversation={current} />{/key}{/if}
			{/snippet}
			{#snippet aside()}
				{#if current}<CustomerPanel name={current.customer} />{/if}
			{/snippet}
		</MasterDetail>
	</main>
</div>
<Toaster position={mode === "one" ? "bottom-center" : "bottom-right"} />

<style>
	.relay {
		--relay-frame: 84rem;
		--relay-tap: 2.75rem;
		max-width: var(--relay-frame);
		margin-inline: auto;
		display: flex;
		flex-direction: column;
		height: var(--ca-vh);
		background: var(--ca-surface-base);
	}
	header {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		padding: var(--ca-space-2) var(--ca-space-4);
	}
	strong {
		font-size: var(--ca-font-size-h5);
		letter-spacing: var(--ca-heading-tracking);
	}
	.shop {
		color: var(--ca-text-secondary);
		white-space: nowrap;
	}
	.relay-end {
		display: flex;
		align-items: center;
		gap: var(--ca-space-4);
		margin-left: auto;
	}
	.relay-end :global(button) {
		display: grid;
		place-items: center;
		width: var(--relay-tap);
		height: var(--relay-tap);
	}
	.relay-team {
		display: flex;
		gap: var(--ca-space-2);
	}
	main {
		flex: 1;
		min-height: 0;
	}
	@media (max-width: 599.98px) {
		.relay-team {
			display: none;
		}
	}
</style>
