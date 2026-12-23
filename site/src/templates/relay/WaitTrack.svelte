<!-- A drawing of the queue: each waiting customer placed on the line from "just now" to the 4 h promise. -->
<script lang="ts">
	import { Avatar } from "@codeatlasdev/ui";
	import { PROMISE } from "./store.svelte";
	import type { Conversation } from "./types";

	let { waiting }: { waiting: Conversation[] } = $props();
</script>

<div class="wait" aria-hidden="true">
	<div class="track">
		<span class="line"></span>
		{#each waiting as c (c.id)}
			<span class="runner" style:--relay-at={Math.min(1, c.waited / PROMISE)}>
				<Avatar alt={c.customer} size="sm" decorative />
			</span>
		{/each}
	</div>
	<div class="scale"><span>now</span><span>2 h</span><span>4 h</span></div>
</div>

<style>
	.wait {
		--relay-dot: var(--ca-space-7);
		--relay-line: 0.25rem;
	}
	.track {
		position: relative;
		height: var(--relay-dot);
	}
	.line {
		position: absolute;
		inset-inline: 0;
		top: calc(50% - var(--relay-line) / 2);
		height: var(--relay-line);
		border-radius: var(--ca-radius-pill);
		background: linear-gradient(90deg, var(--ca-outline-default) 75%, var(--ca-semantic-warning) 75%);
	}
	.runner {
		position: absolute;
		top: 0;
		left: calc(var(--relay-at) * (100% - var(--relay-dot)));
		display: grid;
		place-items: center;
		width: var(--relay-dot);
		height: var(--relay-dot);
		transition: left var(--ca-duration-slow) var(--ca-ease-standard);
	}
	.scale {
		display: flex;
		justify-content: space-between;
		color: var(--ca-text-hint);
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
	}
</style>
