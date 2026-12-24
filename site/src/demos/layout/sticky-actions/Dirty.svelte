<script lang="ts">
  import { StickyActions, Button, TextField, Stack } from '@codeatlasdev/ui';

  const SAVED = { name: 'Harbour Cycles', email: 'hello@harbourcycles.shop', street: '14 Quay Street' };
  let shop = $state({ ...SAVED });
  const dirty = $derived(JSON.stringify(shop) !== JSON.stringify(SAVED));
</script>

<div class="scroller">
  <Stack gap="4">
    <TextField label="Shop name" bind:value={shop.name} />
    <TextField label="Contact email" bind:value={shop.email} />
    <TextField label="Street" bind:value={shop.street} />
  </Stack>
  <StickyActions show={dirty}>
    <Button variant="ghost" onclick={() => (shop = { ...SAVED })}>Cancel</Button>
    <Button variant="filled">Save</Button>
  </StickyActions>
</div>

<style>
  .scroller { --scroller-max-height: 240px; width: 100%; max-height: var(--scroller-max-height); overflow-y: auto; padding: var(--ca-space-1) var(--ca-space-4) 0; }
</style>
