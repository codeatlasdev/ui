<script lang="ts">
	import Button from "./Button.svelte";

	let {
		reason,
		disabled = true,
		href,
		onclick,
		onsubmit,
	}: {
		reason?: string;
		disabled?: boolean;
		href?: string;
		onclick?: () => void;
		onsubmit?: () => void;
	} = $props();
</script>

<form
	onsubmit={(e) => {
		e.preventDefault();
		onsubmit?.();
	}}
>
	<input aria-label="Name" />
	{#if href}
		<Button {href} {disabled} disabledReason={reason} {onclick}>Open</Button>
	{:else}
		<Button type="submit" {disabled} disabledReason={reason} {onclick}>Save</Button>
	{/if}
</form>
