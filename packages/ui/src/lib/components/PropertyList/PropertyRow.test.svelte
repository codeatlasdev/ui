<script lang="ts">
	import PropertyList from "./PropertyList.svelte";
	import PropertyRow from "./PropertyRow.svelte";

	let owner = $state("Maria");
</script>

<PropertyList label="Deal">
	<PropertyRow label="Owner">
		{#snippet value()}{owner}{/snippet}
		{#snippet editor({ save })}<button type="button" onclick={() => save("Ana")}>Pick Ana</button>{/snippet}
	</PropertyRow>
	<PropertyRow label="Amount" inline>
		{#snippet value()}R$ 10{/snippet}
		{#snippet editor()}<input aria-label="New amount" />{/snippet}
	</PropertyRow>
	<PropertyRow label="Tag">
		{#snippet editor()}<span>x</span>{/snippet}
	</PropertyRow>
</PropertyList>
