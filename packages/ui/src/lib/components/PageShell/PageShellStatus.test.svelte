<script lang="ts">
	import Card from "../Card/Card.svelte";
	import StatusChip from "../StatusChip/StatusChip.svelte";
	import PageShell from "./PageShell.svelte";

	let {
		loaded = false,
		skeleton = 0,
		chips = 4,
	}: { loaded?: boolean; skeleton?: number; chips?: number } = $props();
	const labels = ["Active", "Overdue invoice", "Priority customer", "Contract renewal in 30 days", "Two open tickets", "Onboarding"];
</script>

<PageShell title="Customer" description="Account overview." statusSkeleton={loaded ? 0 : skeleton}>
	{#snippet status()}
		{#if loaded}
			{#each labels.slice(0, chips) as label (label)}<StatusChip status="info" {label} />{/each}
		{/if}
	{/snippet}
	{#snippet aside()}
		<Card title="Summary" skeleton={!loaded}><p>Owner: Ana</p></Card>
	{/snippet}
	<!-- The recipe of the guide: the list keeps the typical row count while it loads. -->
	<ul class="probe-list">
		{#each [1, 2, 3] as n (n)}<li class="probe-row" aria-busy={!loaded}>{loaded ? `Row ${n}` : "\u2007"}</li>{/each}
	</ul>
</PageShell>

<style>
	.probe-row { block-size: 2rem; }
</style>
