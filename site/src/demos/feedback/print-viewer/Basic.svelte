<script lang="ts">
  import { Button, Card, Switch } from '@codeatlasdev/ui';
  import { PrintViewer } from '@codeatlasdev/ui/print';

  let open = $state(false);
  let prices = $state(true);
  const lines = [
    { name: 'Canvas pannier', price: '$89.00' },
    { name: 'Full service', price: '$145.00' },
  ];
</script>

<div class="summary">
  <Card title="Order 4821 · Priya Raman" headingLevel={3}>
    <p>{lines.map((l) => l.name).join(', ')}. Ready on Tuesday.</p>
    <Button variant="outlined" onclick={() => (open = true)}>Preview order</Button>
  </Card>
</div>
<PrintViewer bind:open title="Order 4821">
  {#snippet panel()}
    <Switch label="Show prices" bind:checked={prices} />
  {/snippet}
  {#snippet document()}
    <div class="order">
      <h3>Order 4821</h3>
      <ul>
        {#each lines as line (line.name)}
          <li><span>{line.name}</span>{#if prices}<span>{line.price}</span>{/if}</li>
        {/each}
      </ul>
    </div>
  {/snippet}
</PrintViewer>

<style>
  .summary { max-inline-size: 28rem; margin-inline: auto; }
  .order { padding: var(--ca-space-6); }
  .order ul { margin: 0; padding: 0; list-style: none; }
  .order li { display: flex; justify-content: space-between; gap: var(--ca-space-4); padding-block: var(--ca-space-2); border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle); }
</style>
