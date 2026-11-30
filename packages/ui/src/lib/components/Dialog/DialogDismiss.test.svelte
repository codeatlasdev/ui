<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Spinner from "../Spinner/Spinner.svelte";
	import Dialog from "./Dialog.svelte";

	let { spinner = false }: { spinner?: boolean } = $props();
	let open = $state(false);
	let clicks = $state(0);
</script>

<Button onclick={() => (open = true)}>Open</Button>
<Button onclick={() => clicks++}>Other</Button>
<output data-testid="clicks">{clicks}</output>

<Dialog bind:open title="Saving" size="sm">
	{#if spinner}<Spinner label="Saving" />{/if}
	hello
</Dialog>
