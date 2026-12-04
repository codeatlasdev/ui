<script lang="ts">
  import { Card, EmptyState, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  type Thread = { id: string; name: string; last: string };
  let selected = $state<string | null>(null);
  const threads = createResource<Thread[]>(async () => [
    { id: 'maria', name: 'Maria Souza', last: 'The report is attached.' },
    { id: 'joao', name: 'João Lima', last: 'Can we move the call?' },
    { id: 'ana', name: 'Ana Costa', last: 'Thanks, signed.' },
  ]);
  const open = $derived(threads.data?.find((t) => t.id === selected));
</script>

<div class="frame">
  <Screen kind="master-detail" resource={threads} entity={{ title: 'Inbox' }} primary={{ id: 'compose', label: 'New message', run: () => {} }} bind:selected detailTitle={open?.name}>
    {#snippet empty()}<EmptyState title="No conversations yet" />{/snippet}
    {#snippet master(all)}
      <ul class="rows">
        {#each all as t (t.id)}
          <li><button type="button" class="row" aria-current={t.id === selected ? 'true' : undefined} onclick={() => (selected = t.id)}><strong>{t.name}</strong><span>{t.last}</span></button></li>
        {/each}
      </ul>
    {/snippet}
    {#snippet detail()}<div class="thread"><p>{open?.last}</p></div>{/snippet}
    {#snippet unselected()}<EmptyState title="Select a conversation" />{/snippet}
    {#snippet aside()}<Card title="Contact"><p>Customer since 2024.</p></Card>{/snippet}
  </Screen>
</div>

<style>
  /* The screen is a size container: it adds no width of its own, so the frame takes the preview's (#1748). */
  .frame { inline-size: 100%; block-size: 34rem; display: flex; flex-direction: column; }
  .rows { margin: 0; padding: 0; list-style: none; }
  .row { display: grid; gap: var(--ca-space-1); inline-size: 100%; min-block-size: var(--ca-touch-target); padding: var(--ca-space-3) var(--ca-page-px); text-align: start; background: none; border: 0; color: inherit; cursor: pointer; }
  .row span { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .row[aria-current='true'] { background: var(--ca-action-selected); }
  .thread { padding: var(--ca-space-4); }
</style>
