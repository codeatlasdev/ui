<script lang="ts">
  import { Card, EmptyState, Screen, TextField } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const deal = createResource<{ name: string; owner: string }>(async () => ({ name: 'Renewal of Acme Corp', owner: 'Ana Souza' }));
</script>

<Screen kind="form" resource={deal} entity={{ title: 'Edit deal' }} backHref="#deals" primary={{ id: 'save', label: 'Save deal', run: () => {} }} secondary={[{ id: 'cancel', label: 'Cancel', run: () => {} }]}>
  {#snippet empty()}<EmptyState title="This deal no longer exists" />{/snippet}
  {#snippet children(d)}
    <Card title="Details" gap="md">
      <TextField label="Name" value={d.name} />
      <TextField label="Owner" value={d.owner} />
    </Card>
  {/snippet}
  {#snippet aside()}<Card title="Preview"><p>How the deal looks on the board.</p></Card>{/snippet}
</Screen>
