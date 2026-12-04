<script lang="ts">
	import Button from "../components/Button/Button.svelte";
	import Dialog from "../components/Dialog/Dialog.svelte";
	import { registerHotkey } from "./hotkeys.svelte.js";

	let { calls }: { calls: string[] } = $props();
	let open = $state(false);

	$effect(() =>
		registerHotkey({ keys: "mod+k", allowInInput: true, handler: () => calls.push("global") })
	);
	$effect(() => registerHotkey({ keys: "g", scope: "dialog", handler: () => calls.push("dialog") }));
</script>

<Button onclick={() => (open = true)}>Open</Button>
<Dialog bind:open title="Quick switcher"><input aria-label="Search" /></Dialog>
