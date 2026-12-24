<script lang="ts">
  import { Card, Stack, TextField } from '@codeatlasdev/ui';
  import { centsToDisplay, parseInputToCents } from '@codeatlasdev/ui/forms';

  let pasted = $state('R$ 1.234,56');
  const cents = $derived(parseInputToCents(pasted));
</script>

<Card title="Import a bank line" headingLevel={3} full>
  <Stack gap="3">
    <TextField label="Amount as it was pasted" bind:value={pasted} inputmode="decimal" />
    <dl>
      <dt><code>parseInputToCents</code></dt>
      <dd>{cents}</dd>
      <dt><code>centsToDisplay</code></dt>
      <dd>{centsToDisplay(cents)}</dd>
    </dl>
  </Stack>
</Card>

<style>
  dl { display: grid; grid-template-columns: 1fr auto; gap: var(--ca-space-2) var(--ca-space-4); margin: 0; font-size: var(--ca-font-size-body2); }
  dt { color: var(--ca-text-secondary); }
  dd { margin: 0; text-align: end; font-variant-numeric: tabular-nums; font-weight: var(--ca-font-weight-semibold); }
</style>
