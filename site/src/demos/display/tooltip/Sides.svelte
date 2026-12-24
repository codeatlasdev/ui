<script lang="ts">
  import { Button, Card, Tooltip } from '@codeatlasdev/ui';
</script>

<Card title="Quarterly report" headingLevel={3} full>
  <p>Point at a button, or press and hold it, to read what it does.</p>
  <div class="grid">
    <Tooltip content="Send a link to the team" side="top">
      {#snippet triggerChild(props)}<Button variant="outlined" {...props}>Share</Button>{/snippet}
    </Tooltip>
    <Tooltip content="Download as PDF" side="right">
      {#snippet triggerChild(props)}<Button variant="outlined" {...props}>Export</Button>{/snippet}
    </Tooltip>
    <Tooltip content="Print 4 pages" side="bottom">
      {#snippet triggerChild(props)}<Button variant="outlined" {...props}>Print</Button>{/snippet}
    </Tooltip>
    <Tooltip content="Hide it from the list" side="left">
      {#snippet triggerChild(props)}<Button variant="outlined" {...props}>Archive</Button>{/snippet}
    </Tooltip>
  </div>
</Card>

<style>
  p { margin: 0; color: var(--ca-text-secondary); }
  .grid { display: flex; flex-wrap: wrap; gap: var(--ca-space-3); padding: var(--ca-space-6) 0; align-items: center; justify-content: center; width: 100%; }
</style>
