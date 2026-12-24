<script lang="ts">
  import { Card, formatCurrency } from '@codeatlasdev/ui';
  import { BarChart } from '@codeatlasdev/ui/charts';

  const fmt = (v: number) => formatCurrency(v, 'USD', 'en-US', { notation: 'compact', maximumFractionDigits: 0 });
</script>

<Card full>
  <BarChart label="Orders by month" series={[{ name: 'Revenue', data: [38400, 54200, 71600, 89800] }]} categories={['Q1', 'Q2', 'Q3', 'Q4']} valueFormatter={fmt} height="300px" />
</Card>
