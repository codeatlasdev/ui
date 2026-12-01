<script lang="ts">
  import { Card, EmptyState, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  type Deal = { name: string; owner: string; stage: string; notes: string[] };
  const deal = createResource<Deal | null>(async () => ({ name: 'Renewal of Acme Corp', owner: 'Ana Souza', stage: 'Negotiation', notes: ['Proposal sent on Monday.', 'Buyer asked for a 12-month term.'] }), { isEmpty: (d) => d === null });
</script>

<Screen
  kind="record"
  resource={deal}
  entity={{ title: 'Renewal of Acme Corp', id: 'd1f21275', type: 'Deal' }}
  primary={{ id: 'send', label: 'Send proposal', run: () => {} }}
  secondary={[{ id: 'export', label: 'Export', run: () => {} }]}
  destructive={[{ id: 'delete', label: 'Delete deal', run: () => {}, confirm: 'Delete this deal?' }]}
  status={[{ tone: 'warning', label: 'Overdue invoice' }]}
>
  {#snippet empty()}<EmptyState title="This deal no longer exists" />{/snippet}
  {#snippet children(d)}
    <Card title="Summary"><p>{d?.owner}, {d?.stage}.</p></Card>
  {/snippet}
  {#snippet aside()}<Card title="Properties"><p>Value: $48,000. Close date: 30 days.</p></Card>{/snippet}
  {#snippet feed()}<Card title="Activity"><p>Proposal sent. Buyer replied.</p></Card>{/snippet}
</Screen>
