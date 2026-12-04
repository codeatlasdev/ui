<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Popover from "./Popover.svelte";

	let open = $state(false);
</script>

<header class="bar">
	<span class="brand">Acme</span>
	<Popover mobile="sheet" title="Connection status" bind:open>
		{#snippet triggerChild(props)}<Button {...props}>Status</Button>{/snippet}
		{#snippet children({ close })}
			<p class="probe-body">All services connected.</p>
			<Button onclick={close}>Reconnect all</Button>
		{/snippet}
	</Popover>
</header>

<style>
	.bar { display: flex; justify-content: space-between; padding: 8px; }
</style>
