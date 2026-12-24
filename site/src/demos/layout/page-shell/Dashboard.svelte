<script lang="ts">
  import { PageShell, KpiCard, KpiGrid, Card, Stack, Button } from '@codeatlasdev/ui';
  import { TrendingUp, Users, DollarSign, Activity } from '@lucide/svelte';
</script>

<Card flush full>
  <PageShell title="Dashboard" description="Overview of this month">
    {#snippet actions()}<Button variant="filled" size="sm">New report</Button>{/snippet}

    <Stack gap="6">
      <KpiGrid>
        <KpiCard title="Revenue" value="$118k" trend={23.4} icon={DollarSign} />
        <KpiCard title="Users" value="24.8k" trend={8.1} icon={Users} />
        <KpiCard title="Growth" value="34%" trend={5.6} icon={TrendingUp} />
        <KpiCard title="Uptime" value="99.9%" trend={0.1} icon={Activity} />
      </KpiGrid>

      <Card full>
        <ul class="orders">
          <li><span>Priya Raman · Canvas pannier</span><span>$89.00</span></li>
          <li><span>Marcus Bell · Full service</span><span>$145.00</span></li>
          <li><span>Inês Duarte · Wheel rebuild</span><span>$212.50</span></li>
        </ul>
      </Card>
    </Stack>
  </PageShell>
</Card>

<style>
  .orders { margin: 0; padding: 0; list-style: none; font-size: var(--ca-font-size-body2); }
  .orders li { display: flex; justify-content: space-between; gap: var(--ca-space-4); padding-block: var(--ca-space-2); }
</style>
