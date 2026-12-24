<script lang="ts">
  import { StickyActions, Button } from '@codeatlasdev/ui';

  const lines = [['Full service', '$145'], ['Brake pads', '$32'], ['Gear cables', '$18'], ['Chain', '$40'], ['Wheel true', '$35'], ['Tyres', '$76'], ['Total', '$346']];
</script>

<div class="scroller">
  <ul class="order" aria-label="Your order">
    {#each lines as [item, price] (item)}
      <li><span>{item}</span><span>{price}</span></li>
    {/each}
  </ul>
  <StickyActions align="stretch">
    <Button variant="ghost">Back</Button>
    <Button variant="filled">Continue</Button>
  </StickyActions>
</div>

<style>
  .scroller { --scroller-max-height: 240px; width: 100%; max-height: var(--scroller-max-height); overflow-y: auto; padding: 0 var(--ca-space-4); }
  .order { margin: 0; padding: 0; list-style: none; }
  .order li { display: flex; justify-content: space-between; padding-block: var(--ca-space-3); border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle); }
</style>
