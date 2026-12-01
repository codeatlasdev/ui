<script lang="ts">
  import { Card, EmptyState, Screen, Switch } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const prefs = createResource<{ digest: boolean; mentions: boolean }>(async () => ({ digest: true, mentions: false }));
</script>

<Screen kind="settings" resource={prefs} entity={{ title: 'Notifications' }} primary={{ id: 'save', label: 'Save changes', run: () => {} }}>
  {#snippet empty()}<EmptyState title="Nothing to configure" />{/snippet}
  {#snippet children(p)}
    <Card title="Email">
      <Switch label="Weekly digest" checked={p.digest} />
      <Switch label="Mentions" checked={p.mentions} />
    </Card>
  {/snippet}
  {#snippet aside()}<Card title="Help"><p>Digests go out on Monday at 8:00.</p></Card>{/snippet}
</Screen>
