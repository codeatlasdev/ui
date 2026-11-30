<script lang="ts">
	import KpiCard from "../KpiCard/KpiCard.svelte";
	import KpiGrid from "./KpiGrid.svelte";
	import KpiSkeleton from "./KpiSkeleton.svelte";

	let { variant = "cards" }: { variant?: "cards" | "strip" } = $props();
</script>

<div style="width:1232px">
	<KpiSkeleton count={4} {variant} />
	<KpiGrid {variant}>
		{#each [0, 1, 2, 3] as i (i)}<KpiCard title={`Metric ${i}`} value={i} hint="Last 14 days" />{/each}
	</KpiGrid>
</div>
