<script lang="ts">
  import { Sheet, Button, SettingGroup, SettingItem } from '@codeatlasdev/ui';
  import { MapPin } from '@lucide/svelte';

  let open = $state(false);
  let snap = $state(0);
  const stops = ['Central station', 'Harbour gate', 'Market square', 'North depot', 'Old mill', 'Riverside', 'Stadium', 'University', 'West terminal', 'Zoo entrance'];
</script>

<Button variant="outlined" onclick={() => (open = true)}>Nearby stops</Button>

<Sheet bind:open bind:snap snapPoints={[0.5, 1]} title="Nearby stops" description={snap === 0 ? 'Drag up for every stop' : 'All stops'}>
  <SettingGroup label="Stops">
    {#each stops as stop (stop)}
      <SettingItem label={stop} description="Next in 4 min" onclick={() => (open = false)} chevron>
        {#snippet icon()}<MapPin size={18} />{/snippet}
      </SettingItem>
    {/each}
  </SettingGroup>
</Sheet>
