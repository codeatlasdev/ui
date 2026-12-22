<script lang="ts">
	import RadioGroup from "./RadioGroup.svelte";

	const themes = [
		{ value: "sand", label: "Sand", description: "Warm paper", swatch: "tan" },
		{ value: "night", label: "Night", swatch: "navy" },
		{ value: "mint", label: "Mint", swatch: "teal", disabled: true },
	];
	let { value = $bindable("sand"), columns = "5rem" }: { value?: string; columns?: 2 | "auto" | (string & {}) } = $props();
</script>

<RadioGroup variant="cards" aria-label="Theme" name="theme" items={themes} {columns} bind:value style="margin: 0">
	{#snippet item({ item: theme, selected })}
		<span data-testid={theme.value} data-swatch={theme.swatch}>{selected ? "on" : "off"}</span>
	{/snippet}
</RadioGroup>
