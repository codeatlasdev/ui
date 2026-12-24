<script lang="ts">
	import { Button, CopyButton, StickyActions } from "@codeatlasdev/ui";

	/** The list being built for an AI: how many, copy it, clear it, or hand it back to the caller. */
	let { ids, text, callback, onclear }: { ids: string[]; text: string; callback: string | null; onclear: () => void } = $props();

	function send() {
		if (callback) location.href = `${callback}${callback.includes("?") ? "&" : "?"}ids=${ids.join(",")}`;
	}
</script>

<StickyActions show={ids.length > 0} align="end">
	<span class="gx__picks"><strong>{ids.length}</strong> in AI list</span>
	<Button variant="ghost" onclick={onclear}>Clear</Button>
	<span data-testid="gallery-picks" data-value={text}>
		<CopyButton value={text} label="Copy list" variant="outlined" toast="List copied" />
	</span>
	{#if callback}
		<Button onclick={send}>Send to AI</Button>
	{/if}
</StickyActions>

<style>
	.gx__picks {
		margin-inline-end: auto;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.gx__picks strong {
		color: var(--ca-text-primary);
		font-variant-numeric: tabular-nums;
	}
</style>
