<script lang="ts">
	import { autofocus } from "../../actions/autofocus.js";
	import Button from "../Button/Button.svelte";
	import Drawer from "../Drawer/Drawer.svelte";
	import Sheet from "../Sheet/Sheet.svelte";
	import Dialog from "./Dialog.svelte";

	let { kind = "dialog", field = "none" }: { kind?: "dialog" | "sheet" | "drawer"; field?: "none" | "action" | "attr" } = $props();
	let open = $state(false);
	// The native attribute through a spread: Svelte's a11y check reads only static attributes.
	const attr = { autofocus: true };
</script>

{#snippet body()}
	{#if field === "action"}
		<input aria-label="Name" use:autofocus />
	{:else if field === "attr"}
		<input aria-label="Name" {...attr} />
	{:else}
		<input aria-label="Name" />
	{/if}
{/snippet}

<Button onclick={() => (open = true)}>Open</Button>
{#if kind === "dialog"}
	<Dialog bind:open title="Edit">{@render body()}</Dialog>
{:else if kind === "sheet"}
	<Sheet bind:open title="Edit">{@render body()}</Sheet>
{:else}
	<Drawer bind:open title="Edit">{@render body()}</Drawer>
{/if}
