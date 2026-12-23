<script lang="ts">
  import BarChart from './BarChart.svelte';
  import ChartCard from './ChartCard.svelte';
  let { legend, description }: { legend?: boolean; description?: string } = $props();
  const series = [{ name: 'Plan', data: [1] }, { name: 'Actual', data: [2] }];
</script>

<ChartCard title="Sales" {series} {legend} {description}>
  <BarChart {series} categories={['a']} />
</ChartCard>
