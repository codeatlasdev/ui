<script lang="ts">
  import { Card, CollectionGroup } from '@codeatlasdev/ui';

  type Queue = { id: string; name: string; people: string[] };
  const queues: Queue[] = [
    { id: 'triage', name: 'Triage', people: ['Ana Souza', 'Bruno Lima'] },
    { id: 'billing', name: 'Billing', people: [] },
    { id: 'refunds', name: 'Refunds', people: [] },
    { id: 'escalations', name: 'Escalations', people: [] },
    { id: 'spam', name: 'Spam review', people: [] },
  ];
  let opened = $state('');
</script>

<div class="queues">
  <CollectionGroup items={queues} count={(q) => q.people.length} name={(q) => q.name} getKey={(q) => q.id} onselect={(q) => (opened = q.name)}>
    {#snippet card(q)}
      <Card title={q.name} headingLevel={3}>
        <ul class="queues__people">
          {#each q.people as person (person)}<li>{person}</li>{/each}
        </ul>
      </Card>
    {/snippet}
  </CollectionGroup>
</div>
<p class="queues__open" aria-live="polite">{opened ? `Opened: ${opened}` : 'Choose a queue in the line.'}</p>

<style>
  .queues { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); gap: var(--ca-space-3); }
  .queues__people { margin: 0; padding-inline-start: var(--ca-space-4); }
  .queues__open { margin: var(--ca-space-3) 0 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
