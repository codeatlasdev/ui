<script lang="ts">
  import { Card } from '@codeatlasdev/ui';
  import { BarChart } from '@codeatlasdev/ui/charts';
  import { cafes, MONTH_NAMES, MONTHS } from '../../torra/data/cafes';
  import { cafeMonths } from '../../torra/data/sales';

  let { from }: { from: number } = $props();

  const LAST = 4;
  const slowing = $derived(
    cafes
      .map((c) => {
        const months = cafeMonths(c).slice(0, LAST + 1);
        return { cafe: c, months, change: months[LAST] - months[from] };
      })
      .filter((r) => r.change < 0)
      .sort((a, b) => a.change - b.change)
  );
  const names = $derived(new Intl.ListFormat('en-US').format(slowing.map((r) => r.cafe.name)));
  const lost = $derived(-slowing.reduce((sum, r) => sum + r.change, 0));
</script>

<Card title="{names} buy {lost} kg less a month than in {MONTH_NAMES[from]}" headingLevel={2} gap="md">
  <ul>
    {#each slowing as row (row.cafe.id)}
      <li><strong>{row.cafe.contact}</strong> at {row.cafe.name}: {row.months[from]} kg in {MONTH_NAMES[from]}, {row.months[LAST]} kg in {MONTH_NAMES[LAST]}.</li>
    {/each}
  </ul>
  <BarChart
    horizontal
    series={[
      { name: MONTHS[from], data: slowing.map((r) => r.months[from]) },
      { name: MONTHS[LAST], data: slowing.map((r) => r.months[LAST]) },
    ]}
    categories={slowing.map((r) => r.cafe.name.split(' ')[0])}
    valueFormatter={(v) => `${v} kg`}
    label="Kilos a month"
    height="220px"
  />
</Card>

<style>
  ul { margin: 0; padding-left: var(--ca-space-5); color: var(--ca-text-secondary); }
  strong { color: var(--ca-text-primary); }
</style>
