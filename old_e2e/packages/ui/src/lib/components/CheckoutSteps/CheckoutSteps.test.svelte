<script lang="ts">
	import { untrack } from "svelte";
	import Button from "../Button/Button.svelte";
	import TextField from "../TextField/TextField.svelte";
	import CheckoutSteps from "./CheckoutSteps.svelte";

	let {
		initial = "identify",
		done = [],
		onedit,
	}: { initial?: string; done?: string[]; onedit?: (id: string) => void } = $props();

	const order = ["identify", "details", "payment"];
	let open = $state<string | undefined>(untrack(() => initial));
	let finished = $state<string[]>(untrack(() => done));
	let email = $state("ana@example.com");

	const steps = $derived([
		{ id: "identify", title: "Identify", summary: email, done: finished.includes("identify") },
		{ id: "details", title: "Details", summary: "Ana Lima, Rua A 10", done: finished.includes("details") },
		{ id: "payment", title: "Payment", done: finished.includes("payment") },
	]);

	function next(id: string) {
		finished = [...new Set([...finished, id])];
		open = order[order.indexOf(id) + 1];
	}
</script>

<CheckoutSteps {steps} bind:open {onedit}>
	{#snippet step(item)}
		{#if item.id === "identify"}
			<TextField label="Email" bind:value={email} />
		{:else if item.id === "details"}
			<TextField label="Full name" />
		{:else}
			<TextField label="Card number" />
		{/if}
		<Button onclick={() => next(item.id)}>Continue from {item.title}</Button>
	{/snippet}
</CheckoutSteps>
