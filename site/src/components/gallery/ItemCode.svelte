<script lang="ts">
	import { Button, CopyButton } from "@codeatlasdev/ui";
	import { Check, Plus } from "@lucide/svelte";
	import type { Snippet } from "svelte";

	interface Props {
		source: string;
		listing: Snippet;
		prompt: string;
		picked: boolean;
		pickText: string;
		onpick: () => void;
	}
	let { source, listing, prompt, picked, pickText, onpick }: Props = $props();

	const SHORT = 18;
	const lines = $derived(source.split("\n").length);
	let all = $state(false);
</script>

<section class="iv-code" id="code" aria-labelledby="code-title">
	<h2 id="code-title">Code</h2>
	<div class={["iv-code__box", { "iv-code__box--cut": !all && lines > SHORT }]}>
		{@render listing()}
	</div>
	{#if lines > SHORT}
		<Button variant="ghost" fullWidth aria-expanded={all} onclick={() => (all = !all)}>
			{all ? "Show less" : `Show all ${lines} lines`}
		</Button>
	{/if}
</section>

<section class="iv-code" id="ai" aria-labelledby="ai-title">
	<h2 id="ai-title">Build it with an AI assistant</h2>
	<p class="iv-code__note">
		Copy this request into your assistant (Claude, Cursor, Copilot). It names the parts, the timing and the
		keyboard behaviour of this demo.
	</p>
	<div class="iv-code__actions">
		<CopyButton value={prompt} label="Copy AI prompt" variant="filled" toast="Prompt copied" />
		<Button variant="outlined" aria-pressed={picked} onclick={onpick}>
			{#snippet leading()}
				{#if picked}<Check size={16} aria-hidden="true" />{:else}<Plus size={16} aria-hidden="true" />{/if}
			{/snippet}
			{picked ? "In AI list" : "Add to AI list"}
		</Button>
		{#if picked}
			<CopyButton value={pickText} label="Copy list" variant="ghost" />
			<span data-testid="viewer-pick" data-value={pickText}></span>
		{/if}
	</div>
	<details class="iv-code__prompt">
		<summary>Read the prompt</summary>
		<pre data-testid="viewer-prompt-text">{prompt}</pre>
	</details>
</section>

<style>
	.iv-code {
		--iv-code-cut: 22rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-3);
		min-width: 0;
		scroll-margin-top: var(--ca-space-16);
	}
	.iv-code h2 {
		margin: 0;
		font-size: var(--ca-font-size-h5);
	}
	.iv-code__box :global(pre) {
		margin: 0;
		padding: var(--ca-space-4);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-raised) !important;
		font-size: var(--ca-font-size-caption);
		line-height: var(--ca-code-line-height);
		tab-size: 2;
	}
	.iv-code__box--cut {
		max-height: var(--iv-code-cut);
		overflow: hidden;
		mask-image: linear-gradient(to bottom, currentcolor 75%, transparent);
	}
	.iv-code__prompt pre {
		margin: 0;
		padding: var(--ca-space-4);
		overflow-x: auto;
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-sunken);
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-caption);
		line-height: var(--ca-code-line-height);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.iv-code__note {
		max-width: 40rem;
		margin: 0;
		color: var(--ca-text-secondary);
	}
	.iv-code__actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-2);
	}
	.iv-code__prompt summary {
		display: flex;
		align-items: center;
		min-height: var(--ca-touch-target);
		color: var(--ca-text-secondary);
	}
</style>
