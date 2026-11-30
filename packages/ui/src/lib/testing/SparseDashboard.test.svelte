<script lang="ts">
  // The "Dashboard with little data" recipe of the docs (getting-started/recipes, #1003), verbatim but for
  // the messages: a copy, so the test below proves the recipe. Update both together.
  import { ArrowUpRight, Inbox, MessageSquare, Timer, Users } from '@lucide/svelte';
  import Button from '../components/Button/Button.svelte';
  import Card from '../components/Card/Card.svelte';
  import EmptyState from '../components/EmptyState/EmptyState.svelte';
  import KpiCard from '../components/KpiCard/KpiCard.svelte';
  import KpiGrid from '../components/KpiGrid/KpiGrid.svelte';
  import PageShell from '../components/PageShell/PageShell.svelte';
  import Stepper from '../components/Stepper/Stepper.svelte';
  import LineChart from '../charts/LineChart.svelte';

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const chats = [0, 2, 1, 4, 3, 5, 3];
  const setup = [
    { label: 'Connect a number', description: 'Messages start arriving here' },
    { label: 'Invite your team', description: 'Two people can answer at once' },
    { label: 'Add a quick reply', description: 'One tap for the answers you repeat' },
    { label: 'Turn on the assistant', description: 'It answers outside office hours' },
  ];
</script>

<main id="main" tabindex="-1">
  <PageShell title="Overview" density="compact" layout="dashboard" fit scroll={false}>
    {#snippet actions()}
      <Button size="sm" variant="ghost">{#snippet leading()}<ArrowUpRight size={16} />{/snippet}Open inbox</Button>
    {/snippet}
    <KpiGrid>
      <KpiCard title="Open chats" value="3" trend={50} hint="vs last week" icon={MessageSquare} />
      <KpiCard title="Waiting" value="0" hint="longest wait today: 2 min" icon={Inbox} />
      <KpiCard title="First reply" value="4 min" trend={-12} trendTone="positive-down" hint="median, this week" icon={Timer} />
      <KpiCard title="Contacts" value="18" trend={6} hint="since Monday" icon={Users} />
    </KpiGrid>
    <div class="sd-grid">
      <Card title="Chats this week" headingLevel={2} gap="md">
        <div class="sd-chart"><LineChart series={[{ name: 'Chats', data: chats }]} categories={days} area height="100%" /></div>
      </Card>
      <div class="sd-side">
        <Card title="Get set up" headingLevel={2}>
          <Stepper steps={setup} current={1} orientation="vertical" />
        </Card>
        <!-- Empty queues are one line, not a card each (R5). -->
        <EmptyState size="row" title="Nothing pending in Sales, Support and Billing" />
      </div>
    </div>
  </PageShell>
</main>

<style>
  /* The work area takes the rest of the screen (PageShell fit): the chart grows into it instead of
     leaving it empty; beside it, what to do next while the numbers are small. One column on a phone. */
  .sd-grid { flex: 1; display: grid; gap: var(--ca-space-4); grid-template-columns: minmax(0, 1fr); }
  .sd-chart { flex: 1; min-block-size: 15rem; }
  .sd-side { display: flex; flex-direction: column; gap: var(--ca-space-4); }
  @media (min-width: 900px) {
    .sd-grid { grid-template-columns: minmax(0, 2fr) minmax(18rem, 1fr); }
  }
</style>
