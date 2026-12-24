<script lang="ts">
  import { Card, EmptyState, IconTile, KpiCard, KpiGrid, Screen, Timeline, TrendLine, UserCell, type CatTone, type IconComponent } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { CalendarDays, ChartColumn, FileWarning, Handshake, Percent, Receipt, Wallet } from '@lucide/svelte';

  type Kpi = { id: string; title: string; value: string; hint: string; trend?: number; icon: IconComponent; tone: CatTone; days: number[] };
  const month = createResource<Kpi[]>(async () => [
    { id: 'revenue', title: 'Revenue', value: '$48,200', hint: 'Goal: $52,000', trend: 12.4, icon: Wallet, tone: 'cat-1', days: [4, 6, 5, 8, 7, 9, 11] },
    { id: 'deals', title: 'New deals', value: '18', hint: '5 from referrals', trend: 6.1, icon: Handshake, tone: 'cat-3', days: [2, 1, 3, 2, 4, 3, 3] },
    { id: 'win-rate', title: 'Win rate', value: '31%', hint: 'Best month: 38%', trend: -2.3, icon: Percent, tone: 'cat-5', days: [36, 35, 33, 34, 32, 30, 31] },
    { id: 'invoices', title: 'Open invoices', value: '6', hint: '2 are late', icon: Receipt, tone: 'cat-7', days: [9, 8, 8, 7, 7, 6, 6] },
  ]);
  const closing = [
    { company: 'Riverside School', next: 'Contract with legal', day: 'Dec 23', value: '$27,000' },
    { company: 'Cedar Architects', next: 'Demo on Thursday', day: 'Dec 28', value: '$18,500' },
    { company: 'Atlas Couriers', next: 'Waiting to sign', day: 'Dec 30', value: '$15,900' },
    { company: 'Lumen Studio', next: 'Security form', day: 'Dec 31', value: '$12,400' },
  ];
  const waiting = [
    { name: 'Initech', note: 'Read the proposal today', href: '#initech' },
    { name: 'Hooli', note: 'Trial ends on Friday', href: '#hooli' },
  ];
  const m = {
    empty: 'No numbers yet', start: 'They appear once the first deal is won.', week: 'last 7 days',
    closing: 'Closing this month', today: 'Needs you today', late: 'Two invoices are late', activity: 'Activity',
  };
</script>

<Screen kind="dashboard" resource={month} entity={{ title: 'This month', icon: ChartColumn, tone: 'cat-2' }} primary={{ id: 'report', label: 'Share report', run: () => {} }} secondary={[{ id: 'range', label: 'Last 30 days', icon: CalendarDays, run: () => {} }]}>
  {#snippet empty()}<EmptyState scene="chart" title={m.empty} description={m.start} />{/snippet}
  {#snippet children(kpis)}
    <KpiGrid>
      {#each kpis as k (k.id)}
        <KpiCard title={k.title} value={k.value} hint={k.hint} trend={k.trend} icon={k.icon} tone={k.tone} iconStyle="tile">
          {#snippet chart()}<TrendLine data={k.days} color="var(--ca-{k.tone})" label="{k.title}, {m.week}" />{/snippet}
        </KpiCard>
      {/each}
    </KpiGrid>
    <Card title={m.closing}>
      <ul class="closing">
        {#each closing as d (d.company)}
          <li><div class="who"><UserCell size="md" name={d.company} note={d.next} href="#deal" /></div><span>{d.day}</span><strong>{d.value}</strong></li>
        {/each}
      </ul>
    </Card>
  {/snippet}
  {#snippet aside()}
    <Card title={m.today} gap="md">
      <div class="late"><IconTile icon={FileWarning} tone="cat-7" size="sm" /><a class="ca-hit" href="#invoices">{m.late}</a></div>
      {#each waiting as w (w.name)}<UserCell {...w} />{/each}
    </Card>
  {/snippet}
  {#snippet feed()}
    <Card title={m.activity}>
      <Timeline items={[
        { label: 'Globex signed', description: 'Two years, $21,300.', date: 'Today, 10:40', variant: 'success' },
        { label: 'Initech opened the proposal', description: 'Third time this week.', date: 'Today, 09:05', variant: 'info' },
        { label: 'Umbrella paid invoice 1042', date: 'Yesterday' },
      ]} />
    </Card>
  {/snippet}
</Screen>

<style>
  .closing { display: grid; gap: var(--ca-space-4); margin: 0; padding: 0; list-style: none; }
  .closing li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-2) var(--ca-space-6); font-variant-numeric: tabular-nums; }
  .closing .who { flex: 1 1 12rem; min-inline-size: 0; }
  .late { display: flex; align-items: center; gap: var(--ca-space-2); }
</style>
