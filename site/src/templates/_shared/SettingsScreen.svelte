<script lang="ts">
  // How the roastery runs. Each choice says, under it, what it changes today.
  import { AppSettings, Button, PageShell, toast } from '@codeatlasdev/ui';
  import { Flame, Package, Users } from '@lucide/svelte';
  import { team } from '../torra/data/team';
  import OrderSettings from './settings/OrderSettings.svelte';
  import RoastSettings from './settings/RoastSettings.svelte';
  import TeamSettings from './settings/TeamSettings.svelte';

  const TABS = [
    { value: 'roasting', label: 'Roasting', icon: Flame },
    { value: 'orders', label: 'Orders', icon: Package },
    { value: 'team', label: 'Team', icon: Users, badge: team.length },
  ];
  let tab = $state('roasting');
</script>

<PageShell title="Roastery" description="How orders become batches.">
  {#snippet actions()}
    <Button variant="filled" size="sm" onclick={() => toast.success('Saved. Today’s plan uses the new settings.')}>Save</Button>
  {/snippet}
  <AppSettings embedded tabs={TABS} activeTab={tab} onTabChange={(t) => (tab = t)}>
    {#snippet children(current)}
      <div hidden={current !== 'roasting'}><div class="cards"><RoastSettings /></div></div>
      <div hidden={current !== 'orders'}><div class="cards"><OrderSettings /></div></div>
      <div hidden={current !== 'team'}><TeamSettings /></div>
    {/snippet}
  </AppSettings>
</PageShell>

<style>
  /* The sections share the width, so the form ends where Save does; a wrapped one takes the whole row. */
  .cards { --card-min: 16rem; display: flex; flex-wrap: wrap; gap: var(--ca-space-4); }
  .cards > :global(*) { flex: 1 1 var(--card-min); min-width: 0; }
</style>
