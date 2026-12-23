<script lang="ts">
  // The one chart of the day, titled with what it shows.
  import { Button, Card } from '@codeatlasdev/ui';
  import { LineChart } from '@codeatlasdev/ui/charts';
  import { MONTHS } from '../../torra/data/cafes';
  import { coffee } from '../../torra/data/coffees';
  import { coffeeMonths } from '../../torra/data/sales';

  let { base }: { base: string } = $props();

  // Full months only: September is not over.
  const months = MONTHS.slice(0, 5);
  const series = (['espresso', 'yirga'] as const).map((id) => ({ name: id === 'espresso' ? 'House' : 'Yirga', data: coffeeMonths(id).slice(0, 5) }));
  const change = ([first, , , , last]: number[]) => Math.abs(last - first);
</script>

<Card title="{coffee('yirga').name} is up {change(series[1].data)} kg a month since April. The house blend is down {change(series[0].data)}." headingLevel={2}>
  <LineChart {series} categories={months} valueFormatter={(v) => `${v} kg`} label="Kilos a month" height="240px" />
  <Button variant="ghost" href="{base}/reports/">See every coffee and cafe</Button>
</Card>
