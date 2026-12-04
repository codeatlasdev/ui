<script lang="ts">
	import ChoiceList from "../forms/ChoiceList.svelte";
	import TreeViewHarness from "../components/TreeView/TreeViewHarness.test.svelte";

	let { kind }: { kind: "choices" | "tree" } = $props();
	const options = [
		{ value: "basic", label: "Basic" },
		{ value: "pro", label: "Pro" },
		{ value: "team", label: "Team" },
	];
</script>

<div class="frame">
	{#if kind === "choices"}
		<ChoiceList {options} label="Plan" onpick={() => {}} />
	{:else}
		<TreeViewHarness />
	{/if}
</div>

<style>
	.frame { padding: 24px; width: 320px; }
</style>
