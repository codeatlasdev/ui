<script lang="ts">
  import { Button, EmptyState, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const deals = createResource<string[]>(async () => ['Acme Corp renewal', 'Globex expansion', 'Initech pilot', 'Umbrella upsell', 'Hooli renewal', 'Stark onboarding']);
</script>

<Screen kind="list" resource={deals} entity={{ title: 'Deals' }} primary={{ id: 'new', label: 'New deal', run: () => {} }} secondary={[{ id: 'export', label: 'Export', run: () => {} }]}>
  {#snippet empty()}
    <EmptyState title="No deals yet" description="Create the first one to start the pipeline.">
      {#snippet actions()}<Button variant="outlined" size="sm">Import deals</Button>{/snippet}
    </EmptyState>
  {/snippet}
  {#snippet children(rows)}
    <ul class="rows">
      {#each rows as row (row)}<li>{row}</li>{/each}
    </ul>
  {/snippet}
  {#snippet aside()}<p class="hint">Filters and saved views sit here from 840 px, under the list below it.</p>{/snippet}
</Screen>

<style>
  .rows { display: grid; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; }
  .rows li { min-block-size: 3rem; display: flex; align-items: center; padding-inline: var(--ca-space-3); border-radius: var(--ca-radius-md); background: var(--ca-action-hover); }
  .hint { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
