<script lang="ts">
  import { Card, Grid, Stack, Flex } from '@codeatlasdev/ui';
  import { Sparkline } from '@codeatlasdev/ui/charts';

  const kpis = [
    { label: 'Monthly Revenue', value: '$112k', change: '+18.4%', trend: 'up' as const, data: [42, 51, 58, 63, 72, 80, 88, 95, 112] },
    { label: 'Active Users', value: '24.8k', change: '+12.1%', trend: 'up' as const, data: [18, 19, 21, 20, 22, 23, 22, 24, 25] },
    { label: 'Churn Rate', value: '2.3%', change: '-0.4%', trend: 'down' as const, data: [3.1, 2.9, 2.8, 2.7, 2.9, 2.6, 2.5, 2.4, 2.3] },
    { label: 'Avg Session', value: '4m 12s', change: '-8.2%', trend: 'down' as const, data: [5.1, 4.8, 4.6, 4.7, 4.4, 4.5, 4.3, 4.2, 4.2] },
  ];
</script>

<!-- Columns follow the room the grid has, not the window. -->
<Grid class="kpis" gap="4">
  {#each kpis as k}
    <Card>
      <Stack gap="2">
        <span class="meta">{k.label}</span>
        <span class="value">{k.value}</span>
        <Flex justify="between" align="center" gap="2">
          <span class={['change', { up: k.trend === 'up', down: k.trend === 'down' }]}>{k.change}</span>
          <div class="spark"><Sparkline data={k.data} trend={k.trend} height="32px" /></div>
        </Flex>
      </Stack>
    </Card>
  {/each}
</Grid>

<style>
  :global(.kpis) { grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--ca-space-unit) * 33)), 1fr)); }
  .meta { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .value { font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-bold); color: var(--ca-text-primary); }
  .change { font-size: var(--ca-font-size-caption); }
  .up { color: var(--ca-semantic-success); }
  .down { color: var(--ca-semantic-error); }
  .spark { flex: 1; min-width: 0; }
</style>
