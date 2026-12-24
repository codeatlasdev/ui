<script lang="ts">
  import { Button, Card, Spinner, Stack } from '@codeatlasdev/ui';
</script>

<Card title="Friday's orders" headingLevel={3} full>
  <Stack gap="4">
    <p><Spinner size="sm" /> Saving your changes</p>
    <div class="list">
      <Spinner size="lg" label="Loading orders" />
      <span>Loading 38 orders</span>
    </div>
    <Button disabled fullWidth>
      {#snippet leading()}<Spinner size="md" />{/snippet}
      Sending receipts
    </Button>
  </Stack>
</Card>

<style>
  p { display: flex; align-items: center; gap: var(--ca-space-2); margin: 0; }
  .list { display: grid; justify-items: center; gap: var(--ca-space-3); padding-block: var(--ca-space-6); color: var(--ca-text-secondary); }
</style>
