<script lang="ts">
	import Dialog from "../Dialog/Dialog.svelte";
	import CommandPalette from "../CommandPalette/CommandPalette.svelte";
	import Sheet from "../Sheet/Sheet.svelte";
	import Tooltip from "./Tooltip.svelte";

	let { layer = "dialog" }: { layer?: "dialog" | "sheet" | "palette" } = $props();
	let open = $state(false);
</script>

<Tooltip content="Edit item">
	{#snippet triggerChild(p)}<button {...p} onclick={() => (open = true)}>Edit</button>{/snippet}
</Tooltip>
{#if layer === "dialog"}
	<Dialog bind:open title="Edit"><p>body</p></Dialog>
{:else if layer === "palette"}
	<CommandPalette modules={[]} onNavigate={() => {}} />
{:else}
	<Sheet bind:open title="Edit"><p>body</p></Sheet>
{/if}
