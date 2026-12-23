<script lang="ts">
  // How the roastery runs. Each choice says, under it, what it changes today.
  import { AppSettings, Button, Stack, toast } from '@codeatlasdev/ui';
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

<AppSettings title="Roastery" description="How orders become batches." tabs={TABS} activeTab={tab} onTabChange={(t) => (tab = t)}>
  {#snippet actions()}
    <Button variant="filled" size="sm" onclick={() => toast.success('Saved. Today’s plan uses the new settings.')}>Save</Button>
  {/snippet}
  {#snippet children(current)}
    <div hidden={current !== 'roasting'}><Stack gap="4"><RoastSettings /></Stack></div>
    <div hidden={current !== 'orders'}><Stack gap="4"><OrderSettings /></Stack></div>
    <div hidden={current !== 'team'}><Stack gap="4"><TeamSettings /></Stack></div>
  {/snippet}
</AppSettings>
