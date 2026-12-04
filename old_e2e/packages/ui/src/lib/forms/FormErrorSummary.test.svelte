<script lang="ts">
	import TextField from "../components/TextField/TextField.svelte";
	import { focusInvalid } from "../utils/focus-invalid.js";
	import FormErrorSummary, { type FormError } from "./FormErrorSummary.svelte";

	let { mode = "summary" }: { mode?: "summary" | "first" } = $props();
	let name = $state("");
	let city = $state("");
	let errors = $state<FormError[]>([]);
	let summary = $state<ReturnType<typeof FormErrorSummary>>();
	let form = $state<HTMLFormElement>();

	function submit(e: SubmitEvent) {
		e.preventDefault();
		errors = [
			...(name ? [] : [{ for: "name", message: "Enter the name" }]),
			...(city ? [] : [{ for: "city", message: "Enter the city" }]),
		];
		if (!errors.length) return;
		if (mode === "summary") summary?.focus();
		else requestAnimationFrame(() => form && focusInvalid(form));
	}
</script>

<div class="scroller" data-testid="scroller">
	<form bind:this={form} onsubmit={submit} novalidate>
		<FormErrorSummary bind:this={summary} {errors} />
		<TextField id="name" label="Name" bind:value={name} error={errors.find((e) => e.for === "name")?.message} />
		<!-- Save sits above the fold, so clicking it never scrolls City into view by itself. -->
		<button type="submit">Save</button>
		<div class="spacer"></div>
		<TextField name="city" label="City" bind:value={city} error={errors.find((e) => e.for === "city")?.message} />
	</form>
</div>

<style>
	.scroller { height: 300px; overflow-y: auto; }
	.spacer { height: 900px; }
</style>
