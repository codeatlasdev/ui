<script lang="ts">
  import { Avatar, EmptyState, Kanban, Screen, type KanbanColumn } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { Handshake } from '@lucide/svelte';

  type Deal = { id: string; stage: string; company: string; next: string; value: number };
  const stages = [
    { id: 'new', label: 'New', color: 'var(--ca-cat-1)' },
    { id: 'talking', label: 'Talking', color: 'var(--ca-cat-3)' },
    { id: 'proposal', label: 'Proposal', color: 'var(--ca-cat-5)' },
    { id: 'won', label: 'Won', color: 'var(--ca-semantic-success)' },
  ];
  const deals = createResource<Deal[]>(async () => [
    { id: 'd1', stage: 'new', company: 'Northwind Bakery', next: 'Call back today', value: 4200 },
    { id: 'd2', stage: 'new', company: 'Harbor Clinic', next: 'Send the price list', value: 9800 },
    { id: 'd3', stage: 'new', company: 'Pine Street Gym', next: 'Find who decides', value: 3100 },
    { id: 'd4', stage: 'talking', company: 'Cedar Architects', next: 'Demo on Thursday', value: 18500 },
    { id: 'd5', stage: 'talking', company: 'Lumen Studio', next: 'Answer the security form', value: 12400 },
    { id: 'd6', stage: 'proposal', company: 'Riverside School', next: 'Contract with legal', value: 27000 },
    { id: 'd7', stage: 'proposal', company: 'Atlas Couriers', next: 'Waiting for a signature', value: 15900 },
    { id: 'd8', stage: 'proposal', company: 'Fig & Olive', next: 'Lower the setup fee', value: 6400 },
    { id: 'd9', stage: 'won', company: 'Bluebird Travel', next: 'Kickoff on Monday', value: 21300 },
    { id: 'd10', stage: 'won', company: 'Moss Garden', next: 'Invoice sent', value: 7600 },
  ]);
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const columns = (all: Deal[]): KanbanColumn<Deal>[] => stages.map((s) => ({ ...s, items: all.filter((d) => d.stage === s.id) }));
  const m = { empty: 'No deals in the pipeline', start: 'Add the first company you are talking to.', board: 'Deals pipeline' };
</script>

<Screen kind="board" resource={deals} entity={{ title: 'Pipeline', icon: Handshake, tone: 'cat-1' }} primary={{ id: 'new', label: 'New deal', run: () => {} }}>
  {#snippet empty()}<EmptyState scene="list" title={m.empty} description={m.start} />{/snippet}
  {#snippet children(all)}
    <Kanban columns={columns(all)} getId={(d: Deal) => d.id} label={m.board} emptyColumns="show">
      {#snippet card(deal: Deal)}
        <div class="deal">
          <Avatar alt={deal.company} size="sm" shape="rounded" decorative />
          <strong class="deal__name">{deal.company}</strong>
          <span class="deal__next">{deal.next}</span>
          <span class="deal__value">{money.format(deal.value)}</span>
        </div>
      {/snippet}
      {#snippet summary(column)}{money.format(column.items.reduce((sum, d) => sum + d.value, 0))}{/snippet}
    </Kanban>
  {/snippet}
</Screen>

<style>
  .deal { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: var(--ca-space-1) var(--ca-space-2); }
  .deal__name { font-size: var(--ca-font-size-body2); }
  .deal__next, .deal__value { grid-column: 2; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .deal__value { color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
</style>
