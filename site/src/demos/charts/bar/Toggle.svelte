<script lang="ts">
  import { Card, Flex, Button, formatCurrency } from '@codeatlasdev/ui';
  import { BarChart } from '@codeatlasdev/ui/charts';

  const fmt = (v: number) => formatCurrency(v, 'USD', 'en-US', { notation: 'compact', maximumFractionDigits: 0 });
  let mode = $state<'grouped' | 'stacked'>('grouped');
</script>

<div class="wrap">
  <Flex gap="2">
    <Button variant={mode === 'grouped' ? 'filled' : 'glass'} size="sm" onclick={() => (mode = 'grouped')}>Grouped</Button>
    <Button variant={mode === 'stacked' ? 'filled' : 'glass'} size="sm" onclick={() => (mode = 'stacked')}>Stacked</Button>
  </Flex>
  <Card full>
    <BarChart label="Sales by period"
      series={[
        { name: '2025', data: [44200, 58600, 67400, 81200] },
        { name: '2026', data: [52800, 71400, 84600, 98800] },
      ]}
      categories={['Q1', 'Q2', 'Q3', 'Q4']}
      valueFormatter={fmt}
      stacked={mode === 'stacked'}
      height="300px"
    />
  </Card>
</div>

<style>
  .wrap { width: 100%; display: flex; flex-direction: column; gap: var(--ca-space-3); }
</style>
