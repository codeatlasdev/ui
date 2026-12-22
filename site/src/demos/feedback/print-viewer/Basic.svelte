<script lang="ts">
  import { Button, Switch } from '@codeatlasdev/ui';
  import { PrintViewer } from '@codeatlasdev/ui/print';

  let open = $state(false);
  let prices = $state(true);
  const lines = [
    { name: 'Item A', price: '10.00' },
    { name: 'Item B', price: '24.50' },
  ];
</script>

<Button variant="outlined" onclick={() => (open = true)}>Preview order</Button>
<PrintViewer bind:open title="Order 1">
  {#snippet panel()}
    <Switch label="Show prices" bind:checked={prices} />
  {/snippet}
  {#snippet document()}
    <div class="order">
      <h3>Order 1</h3>
      <ul>
        {#each lines as line (line.name)}
          <li><span>{line.name}</span>{#if prices}<span>{line.price}</span>{/if}</li>
        {/each}
      </ul>
    </div>
  {/snippet}
</PrintViewer>

<style>
  .order { padding: var(--ca-space-6); }
  .order ul { margin: 0; padding: 0; list-style: none; }
  .order li { display: flex; justify-content: space-between; gap: var(--ca-space-4); padding-block: var(--ca-space-2); border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle); }
</style>
