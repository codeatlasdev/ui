<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Drawer from "./Drawer.svelte";

	let { three = true }: { three?: boolean } = $props();
	let open = $state(true);
</script>

<Drawer bind:open title="Customer" side="right" width="360px">
	<p>Details</p>
	{#snippet actions()}
		{#if three}<Button variant="outlined" color="error">Delete customer</Button>{/if}
		<Button variant="outlined">Revoke grant</Button>
		<Button>Grant plan</Button>
	{/snippet}
</Drawer>
