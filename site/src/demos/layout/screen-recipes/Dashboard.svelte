<script lang="ts">
  import { Card, EmptyState, KpiCard, KpiGrid, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const month = createResource<{ label: string; value: string }[]>(async () => [
    { label: 'Revenue', value: '$48,200' },
    { label: 'New deals', value: '18' },
    { label: 'Win rate', value: '31%' },
    { label: 'Open invoices', value: '6' },
  ]);
</script>

<Screen kind="dashboard" resource={month} entity={{ title: 'This month' }} primary={{ id: 'report', label: 'Share report', run: () => {} }} secondary={[{ id: 'range', label: 'Last 30 days', run: () => {} }]}>
  {#snippet empty()}<EmptyState title="No numbers yet" description="They appear once the first deal is won." />{/snippet}
  {#snippet children(kpis)}
    <KpiGrid>
      {#each kpis as k (k.label)}<KpiCard label={k.label} value={k.value} />{/each}
    </KpiGrid>
  {/snippet}
  {#snippet aside()}<Card title="Next steps"><p>Send three proposals before Friday.</p></Card>{/snippet}
  {#snippet feed()}<Card title="Activity"><p>Globex signed. Initech opened the proposal.</p></Card>{/snippet}
</Screen>
