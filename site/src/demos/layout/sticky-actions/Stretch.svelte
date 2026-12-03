<script lang="ts">
  import { StickyActions, Button } from '@codeatlasdev/ui';
</script>

<div class="scroller">
  <div class="filler">Long content…</div>
  <StickyActions align="stretch">
    <Button variant="ghost">Back</Button>
    <Button variant="filled">Continue</Button>
  </StickyActions>
</div>

<style>
  .scroller { --scroller-max-height: 280px; width: 100%; max-height: var(--scroller-max-height); overflow-y: auto; padding: 0 var(--ca-space-4); }
  .filler { --filler-height: 320px; height: var(--filler-height); color: var(--ca-text-secondary); }
</style>
