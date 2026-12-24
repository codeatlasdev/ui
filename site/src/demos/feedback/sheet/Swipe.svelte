<script lang="ts">
  import { Sheet, Button, Stack, Card } from '@codeatlasdev/ui';

  let open = $state(false);
  const accounts = ['Harbour Cycles', 'North Bakery', 'Fern Florist', 'Quay Couriers', 'Mill Street Café', 'Oak Dental', 'Pier Books', 'Tide Surf School'];
  let active = $state(accounts[0]);
</script>

<div class="current">
  <Card title={active} headingLevel={3}>
    <p>You see this shop's orders and customers.</p>
    <Button variant="outlined" onclick={() => (open = true)}>Switch account</Button>
  </Card>
</div>

<Sheet bind:open title="Switch session" description="Choose the active account">
  <Stack gap="1">
    {#each accounts as acc}
      <button class="item" onclick={() => ((active = acc), (open = false))}>{acc}</button>
    {/each}
  </Stack>
</Sheet>

<style>
  .current { max-inline-size: 24rem; margin-inline: auto; }
  .item {
    display: flex;
    align-items: center;
    width: 100%;
    padding: var(--ca-space-2-5) var(--ca-space-3);
    background: transparent;
    border: none;
    border-radius: var(--ca-radius-md);
    font-size: var(--ca-font-size-body2);
    font-family: inherit;
    color: var(--ca-text-primary);
    cursor: pointer;
    text-align: left;
    transition: background var(--ca-duration-fast);
  }
  .item:hover { background: var(--ca-action-hover); }
</style>
