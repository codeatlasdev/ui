<script lang="ts">
  import { EmptyState, Kanban, Screen, type KanbanColumn } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  type Deal = { id: string; name: string };
  const names = ['Acme Corp', 'Globex', 'Initech', 'Umbrella', 'Hooli', 'Stark', 'Wayne', 'Wonka'];
  const deals = createResource<Deal[]>(async () => names.map((name, i) => ({ id: `d${i}`, name })));
  const columns = (all: Deal[]): KanbanColumn<Deal>[] => [
    { id: 'new', label: 'New', items: all.slice(0, 3) },
    { id: 'talking', label: 'Talking', items: all.slice(3, 6) },
    { id: 'won', label: 'Won', items: all.slice(6) },
  ];
</script>

<div class="frame">
  <Screen kind="board" resource={deals} entity={{ title: 'Pipeline' }} primary={{ id: 'new', label: 'New deal', run: () => {} }}>
    {#snippet empty()}<EmptyState title="No deals in the pipeline" />{/snippet}
    {#snippet children(all)}
      <Kanban columns={columns(all)} getId={(d: Deal) => d.id} label="Deals pipeline" emptyColumns="show">
        {#snippet card(deal: Deal)}<strong>{deal.name}</strong>{/snippet}
      </Kanban>
    {/snippet}
  </Screen>
</div>

<style>
  /* The screen is a size container: it adds no width of its own, so the frame takes the preview's (#1748). */
  .frame { inline-size: 100%; block-size: 34rem; display: flex; flex-direction: column; }
</style>
