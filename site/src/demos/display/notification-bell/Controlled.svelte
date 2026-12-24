<script lang="ts">
  import { Card, Flex, NotificationBell } from '@codeatlasdev/ui';

  let items = $state([
    { id: '1', title: 'Deploy succeeded', body: 'prod-api-v2.4 is live', time: '2m ago', read: false, variant: 'success' as const },
    { id: '2', title: 'New comment', body: 'Ana replied on PR #142', time: '18m ago', read: false },
    { id: '3', title: 'Budget alert', body: '80% of monthly quota used', time: '1h ago', read: true, variant: 'warning' as const },
  ]);
</script>

<Card full>
  <Flex justify="between" align="center">
    <strong>Northwind</strong>
    <NotificationBell
      notifications={items}
      onRead={(id) => (items = items.map((n) => (n.id === id ? { ...n, read: true } : n)))}
      onReadAll={() => (items = items.map((n) => ({ ...n, read: true })))}
      onClear={() => (items = [])}
    />
  </Flex>
  <ul>
    {#each items as n (n.id)}
      <li class={{ read: n.read }}><strong>{n.title}</strong> {n.body}</li>
    {:else}
      <li>All caught up.</li>
    {/each}
  </ul>
</Card>

<style>
  ul { display: grid; gap: var(--ca-space-3); margin: var(--ca-space-4) 0 0; padding: 0; list-style: none; font-size: var(--ca-font-size-body2); }
  .read { color: var(--ca-text-secondary); }
</style>
