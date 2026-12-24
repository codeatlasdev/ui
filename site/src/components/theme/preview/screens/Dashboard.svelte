<script lang="ts">
  import {
    Button, Card, Heading, KpiCard, KpiGrid, SegmentedControl, SimpleTable, StatusChip, UserCell,
  } from '@codeatlasdev/ui';
  import { BarChart, LineChart, PieChart, Sparkline } from '@codeatlasdev/ui/charts';
  import { Activity, Plus, TrendingUp, UserPlus, Users } from '@lucide/svelte';

  interface Props {
    /** Changes when the theme's colours do: a chart is a canvas and only reads them when drawn. */
    paint: string;
    /** Of the direction the theme came from. */
    hero?: 'block' | 'type' | 'chart';
    chart?: 'bar' | 'line' | 'area';
  }
  let { paint, hero = 'block', chart = 'bar' }: Props = $props();

  const months = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenue = [42, 51, 58, 63, 72, 80, 88, 95, 112];
  const expenses = [31, 36, 42, 45, 51, 55, 60, 64, 71];
  const fmt = (v: number) => `$${v}k`;
  const ranges = [{ value: '3', label: '3M' }, { value: '6', label: '6M' }, { value: '9', label: '9M' }];
  let range = $state('9');

  const sources = [
    { value: 38, name: 'Organic' },
    { value: 24, name: 'Paid' },
    { value: 19, name: 'Referral' },
    { value: 12, name: 'Direct' },
    { value: 7, name: 'Other' },
  ];

  const recent = [
    { name: 'Ana Lima', email: 'ana@acme.com', plan: 'Pro', active: true, joined: 'Dec 21' },
    { name: 'Carlos Melo', email: 'carlos@apex.io', plan: 'Free', active: true, joined: 'Dec 18' },
    { name: 'Diana Kwan', email: 'diana@nova.dev', plan: 'Team', active: false, joined: 'Dec 16' },
    { name: 'Eduardo Silva', email: 'edu@mesh.ai', plan: 'Pro', active: true, joined: 'Dec 15' },
  ];
</script>

<!-- On a phone the first screen shows what a theme changes: display type, the brand as a fill, a
     primary action, a control and a chart. Keep that order short enough to sit above the dock. -->
<section class="ts-dash" aria-label="Dashboard preview">
  <header class="ts-dash__head">
    <Heading level={2} size="h2">Dashboard</Heading>
    <Button size="sm">
      {#snippet leading()}<Plus size={16} />{/snippet}
      New invoice
    </Button>
  </header>

  <div class={['ts-dash__hero', `ts-dash__hero--${hero}`]}>
    <p class="ts-dash__label">Revenue in December</p>
    <p class="ts-dash__value">$112,400</p>
    <p class="ts-dash__label">Up 18.4% on November</p>
    {#if hero === 'chart'}
      {#key paint}<Sparkline label="Revenue since April" data={revenue} height="3rem" />{/key}
    {/if}
  </div>

  <div class="ts-dash__bars">
    <Card title="Cash flow" headingLevel={3} padding="sm" full>
      {#snippet headerActions()}
        <SegmentedControl aria-label="Months shown" size="sm" items={ranges} bind:value={range} />
      {/snippet}
      {#key paint}
        {@const data = {
          series: [{ name: 'Revenue', data: revenue.slice(-range) }, { name: 'Expenses', data: expenses.slice(-range) }],
          categories: months.slice(-range),
          valueFormatter: fmt,
          height: 'clamp(8.5rem, 30cqi, 15rem)',
        }}
        {#if chart === 'bar'}
          <BarChart label="Cash flow by month" {...data} />
        {:else}
          <LineChart label="Cash flow by month" area={chart === 'area'} {...data} />
        {/if}
      {/key}
    </Card>
  </div>

  <div class="ts-dash__kpis">
    <KpiGrid min="9.5rem">
      <KpiCard title="Active users" value="24.8k" trend={12.1} icon={Users} />
      <KpiCard title="New signups" value="312" trend={8.2} icon={UserPlus} />
      <KpiCard title="Growth rate" value="34%" trend={5.6} icon={TrendingUp} />
      <KpiCard title="Uptime" value="99.9%" trend={0.1} icon={Activity} />
    </KpiGrid>
  </div>

  <div class="ts-dash__pie">
    <Card title="Traffic sources" headingLevel={3} full>
      {#key paint}
        <PieChart label="Sales by channel" data={sources} donut centerLabel={{ value: '100%', label: 'All channels' }} height="15rem" />
      {/key}
    </Card>
  </div>

  <Card title="Recent signups" headingLevel={3} flush full>
    <SimpleTable>
      <thead><tr><th>User</th><th>Plan</th><th>Status</th><th>Joined</th></tr></thead>
      <tbody>
        {#each recent as u (u.email)}
          <tr>
            <td class="primary"><UserCell name={u.name} email={u.email} /></td>
            <td>{u.plan}</td>
            <td><StatusChip status={u.active ? 'success' : 'neutral'} label={u.active ? 'Active' : 'Inactive'} /></td>
            <td>{u.joined}</td>
          </tr>
        {/each}
      </tbody>
    </SimpleTable>
  </Card>
</section>

<style>
  .ts-dash {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--ca-space-3);
    padding: var(--ca-space-3);
    min-width: 0;
  }
  .ts-dash > :global(*) { min-width: 0; }
  .ts-dash__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-3);
    flex-wrap: wrap;
  }
  .ts-dash__hero {
    display: grid;
    align-content: center;
    gap: var(--ca-space-1);
    padding: var(--ca-space-3) var(--ca-space-4);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-brand-fill);
    color: var(--ca-brand-contrast);
  }
  /* The number as the headline, on the page itself. */
  .ts-dash__hero--type { padding-inline: 0; background: none; color: var(--ca-text-primary); }
  .ts-dash__hero--type .ts-dash__value { color: var(--ca-brand-text); font-size: calc(var(--ca-font-size-h1) * 1.5); }
  /* The number over its own curve, on a card. */
  .ts-dash__hero--chart { background: var(--ca-surface-raised); color: var(--ca-text-primary); box-shadow: var(--ca-shadow-sm); }
  .ts-dash__label { margin: 0; font-size: var(--ca-font-size-body2); }
  .ts-dash__value {
    margin: 0;
    font-family: var(--ca-font-display);
    /* Large browser text: the amount stays on one line of a phone. */
    font-size: min(var(--ca-font-size-h1), 13cqi);
    font-weight: var(--ca-font-weight-bold);
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .ts-dash__pie, .ts-dash__bars { display: grid; }
  @container ts-island (min-width: 720px) {
    .ts-dash {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-template-areas: 'head head head' 'hero kpis kpis' 'bars bars pie' 'table table table';
      gap: var(--ca-space-4);
      padding: var(--ca-space-4);
    }
    .ts-dash__head { grid-area: head; }
    .ts-dash__hero { grid-area: hero; }
    .ts-dash__kpis { grid-area: kpis; }
    .ts-dash__bars { grid-area: bars; }
    .ts-dash__pie { grid-area: pie; }
    .ts-dash > :global(:last-child) { grid-area: table; }
  }
</style>
