<script lang="ts">
	import KpiCard from "../KpiCard/KpiCard.svelte";
	import KpiGrid from "./KpiGrid.svelte";
	let { width = "360px" }: { width?: string } = $props();
</script>

<div class="slot" style="--w:{width}">
	<KpiGrid>
		<KpiCard title="Revenue" value="R$ 1.234.567,89" />
		<KpiCard title="Orders" value="12.480" />
		<KpiCard title="Ticket" value="R$ 98,90" />
		<KpiCard title="Refunds" value="R$ 0" />
	</KpiGrid>
</div>

<style>
	.slot { width: var(--w); }
</style>
