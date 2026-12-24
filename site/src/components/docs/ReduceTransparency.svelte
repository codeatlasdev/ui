<script lang="ts">
	import { Button, Surface, Switch, transparency } from "@codeatlasdev/ui";
	import "@codeatlasdev/ui/styles/transparency.css";
	import { onMount } from "svelte";

	onMount(() => transparency.init());
</script>

<div class="settings">
	<Switch
		checked={transparency.reduced}
		onchange={transparency.set}
		label="Reduce transparency"
		description="Solid surfaces instead of blur. Saved on this device."
	/>
	{#if transparency.preference !== "system"}
		<Button variant="ghost" size="sm" onclick={() => transparency.set("system")}>Follow the system setting</Button>
	{/if}
	<div class="previews">
		{#each ["light", "dark"] as scheme (scheme)}
			<div class="backdrop" data-theme-scope={scheme} data-style="glass">
				<Surface material="glass" elevation={3} class="panel">
					<p class="title">Next delivery</p>
					<p class="detail">Friday, between 9 and 12</p>
				</Surface>
			</div>
		{/each}
	</div>
</div>

<style>
	.settings {
		display: grid;
		justify-items: start;
		gap: var(--ca-space-3);
		width: 100%;
	}
	.previews {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-3);
		justify-self: stretch;
	}
	.backdrop {
		flex: 1 1 14rem;
		padding: var(--ca-space-6);
		border-radius: var(--ca-radius-lg);
		background: linear-gradient(135deg, var(--ca-brand-main), var(--ca-semantic-info), var(--ca-semantic-success));
	}
	.backdrop :global(.panel) {
		padding: var(--ca-space-4);
		border-radius: var(--ca-radius-md);
	}
	.title {
		margin: 0 0 var(--ca-space-1);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
	.detail {
		margin: 0;
		color: var(--ca-text-secondary);
	}
</style>
