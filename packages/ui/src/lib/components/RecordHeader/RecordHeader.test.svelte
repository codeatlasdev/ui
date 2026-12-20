<script lang="ts">
	import Button from "../Button/Button.svelte";
	import DropdownMenuItem from "../DropdownMenu/DropdownMenuItem.svelte";
	import RecordHeader from "./RecordHeader.svelte";

	let { full = true }: { full?: boolean } = $props();
</script>

{#if full}
	<RecordHeader title="Nightly import" id="run_8f2c41">
		{#snippet meta()}Succeeded · v12 · 2 h ago{/snippet}
		{#snippet primary()}<Button variant="filled" size="sm">Re-run</Button>{/snippet}
		{#snippet more()}<DropdownMenuItem>Download log</DropdownMenuItem>{/snippet}
	</RecordHeader>
{:else}
	<RecordHeader title="Nightly import" />
{/if}
