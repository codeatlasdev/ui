<script lang="ts">
  import { ScrollArea, Card } from '@codeatlasdev/ui';

  const jobs = ['Brake pads', 'Full service', 'Flat tyre', 'Chain swap', 'Wheel true', 'Gear cables'];
  const items = Array.from({ length: 20 }, (_, i) => `Order ${4830 - i} · ${jobs[i % jobs.length]}`);
</script>

<Card full>
  <ScrollArea maxHeight="220px">
    {#each items as item}
      <div class="item">{item}</div>
    {/each}
  </ScrollArea>
</Card>

<style>
  .item {
    padding: var(--ca-space-2-5) var(--ca-space-4);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-primary);
    border-bottom: 1px solid var(--ca-outline-subtle);
  }
  .item:last-child { border-bottom: none; }
</style>
