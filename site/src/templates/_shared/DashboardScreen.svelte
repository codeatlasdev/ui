<script lang="ts">
  // Dashboard shared by the admin and app templates; each passes its title, link and the few copy differences.
  import { KpiCard, KpiGrid, Card, StatusChip, PageShell, Grid, SimpleTable, UserCell, Button } from '@codeatlasdev/ui';
  import { LineChart, PieChart } from '@codeatlasdev/ui/charts';
  import { TrendingUp, Users, DollarSign, Activity, ArrowUpRight } from '@lucide/svelte';

  interface Props {
    title: string;
    usersHref: string;
    uptimeTitle: string;
    pieCenterLabel: string;
    /** The signups table sits flush against the card edges. */
    flushTable?: boolean;
  }
  let { title, usersHref, uptimeTitle, pieCenterLabel, flushTable = false }: Props = $props();

  const months   = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep'];
  const revenue  = [42000,51000,58000,63000,72000,80000,88000,95000,112000];
  const expenses = [31000,36000,42000,45000,51000,55000,60000,64000,71000];
  const fmt      = (v: number) => `$${(v / 1000).toFixed(0)}k`;

  const pieData = [
    { value: 38, name: 'Organic'  },
    { value: 24, name: 'Paid'     },
    { value: 19, name: 'Referral' },
    { value: 12, name: 'Direct'   },
    { value:  7, name: 'Other'    },
  ];

  const recent = [
    { name: 'Ana Lima',    email: 'ana@acme.com',   plan: 'Pro',  status: 'active',   joined: 'Sep 18' },
    { name: 'Carlos Melo', email: 'carlos@apex.io', plan: 'Free', status: 'active',   joined: 'Sep 17' },
    { name: 'Diana Kwan',  email: 'diana@nova.dev', plan: 'Team', status: 'inactive', joined: 'Sep 15' },
    { name: 'Eduardo S.',  email: 'edu@mesh.ai',    plan: 'Pro',  status: 'active',   joined: 'Sep 14' },
    { name: 'Fiona C.',    email: 'fi@relay.io',    plan: 'Team', status: 'active',   joined: 'Sep 12' },
  ];
</script>

<PageShell {title} description="Monday, September 22, 2026" maxWidth="1200px" gap={24}>
  {#snippet actions()}
    <Button variant="ghost" size="sm">
      {#snippet leading()}<ArrowUpRight size={14} />{/snippet}
      Export
    </Button>
  {/snippet}

  <KpiGrid>
    <KpiCard title="Total Revenue" value="$112k" trend={18.4} icon={DollarSign} />
    <KpiCard title="Active Users"  value="24.8k" trend={12.1} icon={Users}      />
    <KpiCard title="Growth Rate"   value="34%"   trend={5.6}  icon={TrendingUp} />
    <KpiCard title={uptimeTitle}   value="99.9%" trend={0.1}  icon={Activity}   />
  </KpiGrid>

  <Grid class="grid-wide-narrow" gap="5">
    <Card title="Revenue vs Expenses">
      <LineChart
        series={[{ name: 'Revenue', data: revenue }, { name: 'Expenses', data: expenses }]}
        categories={months}
        valueFormatter={fmt}
        area
        height="260px"
      />
    </Card>
    <Card title="Traffic Sources">
      <PieChart data={pieData} donut centerLabel={{ value: '100%', label: pieCenterLabel }} height="260px" />
    </Card>
  </Grid>

  <Card title="Recent Signups" flush={flushTable} full>
    {#snippet headerActions()}
      <Button variant="ghost" size="sm" href={usersHref}>View all →</Button>
    {/snippet}
    <SimpleTable responsive="cards">
      <thead>
        <tr><th>User</th><th>Plan</th><th>Status</th><th>Joined</th></tr>
      </thead>
      <tbody>
        {#each recent as u}
          <tr>
            <td class="primary" data-label="User"><UserCell name={u.name} email={u.email} /></td>
            <td data-label="Plan">{u.plan}</td>
            <td data-label="Status"><StatusChip status={u.status === 'active' ? 'success' : 'neutral'} label={u.status === 'active' ? 'Active' : 'Inactive'} /></td>
            <td data-label="Joined">{u.joined}</td>
          </tr>
        {/each}
      </tbody>
    </SimpleTable>
  </Card>
</PageShell>

<style>
  /* Side by side only where the donut keeps its size; on a phone and a narrow tablet the cards stack. */
  :global(.grid-wide-narrow) { grid-template-columns: minmax(0, 1fr); }
  @media (min-width: 1200px) {
    :global(.grid-wide-narrow) { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  }
</style>
