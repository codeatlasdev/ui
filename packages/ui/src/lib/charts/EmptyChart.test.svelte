<script lang="ts">
  import BarChart from './BarChart.svelte';
  import FunnelChart from './FunnelChart.svelte';
  let { own = false }: { own?: boolean } = $props();
  const series = [{ name: 'Visits', data: [0, 0, 0] }];
</script>

{#if own}
  <BarChart {series} categories={['a', 'b', 'c']} empty>
    {#snippet emptyState()}<button type="button">Share the link</button>{/snippet}
  </BarChart>
  <FunnelChart data={[]} label="Funnel">
    {#snippet emptyState()}<a href="#start">Create a funnel</a>{/snippet}
  </FunnelChart>
{:else}
  <BarChart {series} categories={['a', 'b', 'c']} empty />
  <BarChart {series} categories={['a', 'b', 'c']} empty emptyLabel="Shows up after the first visit" />
{/if}
