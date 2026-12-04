<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Drawer from "./Drawer.svelte";

	interface Props {
		side?: "left" | "right" | "bottom";
		onOpenChange?: (open: boolean) => void;
		/** Extra paragraphs in the body, to make it taller than the panel's max-height. */
		rows?: number;
	}
	let { side = "right", onOpenChange, rows = 0 }: Props = $props();
	let open = $state(false);
</script>

<Button onclick={() => (open = true)}>Open filters</Button>
<Drawer bind:open title="Filters" {side} {onOpenChange}>
	<label>Status <input /></label>
	{#each { length: rows }, i (i)}<p>Row {i + 1}</p>{/each}
	{#snippet actions()}
		<Button variant="outlined" onclick={() => (open = false)}>Clear</Button>
		<Button>Apply</Button>
	{/snippet}
</Drawer>
