<script lang="ts">
  // The cafes: who they are, what they take, and whether they are keeping their rhythm.
  import { AppList, Button, FilterGroup } from '@codeatlasdev/ui';
  import type { UseListStateReturn } from '@codeatlasdev/ui';
  import { Plus } from '@lucide/svelte';
  import { cafes } from '../torra/data/cafes';
  import { cafeState, daysLate } from '../torra/data/rhythm';
  import { plural } from '../torra/format';
  import CafeRow from './users/CafeRow.svelte';

  let { base }: { base: string } = $props();

  // The ones that need a call come first.
  const rows = cafes
    .map((c) => ({ ...c, state: cafeState(c) }))
    .sort((a, b) => daysLate(b) - daysLate(a) || a.name.localeCompare(b.name));
  type Row = (typeof rows)[number];

  const late = rows.filter((c) => c.state === 'late').length;
  const stateOpts = [{ value: 'late', label: 'Late' }, { value: 'steady', label: 'On rhythm' }, { value: 'new', label: 'New' }];
</script>

<AppList
  title="Cafes"
  description="{rows.length} buy from us. {plural(late, 'order is', 'orders are')} late."
  data={rows}
  searchKeys={['name', 'contact', 'area']}
  searchPlaceholder="Search cafe, person or area"
>
  {#snippet actions()}
    <Button variant="filled" href="{base}/users/new/">
      {#snippet leading()}<Plus size={16} />{/snippet}
      Add a cafe
    </Button>
  {/snippet}

  {#snippet filters(list: UseListStateReturn<Row>)}
    <FilterGroup options={stateOpts} value={list.filters['state'] ?? 'all'} onchange={(v) => list.setFilter('state', v)} />
  {/snippet}

  {#snippet children(list: UseListStateReturn<Row>)}
    <p class="legend" aria-hidden="true"><i></i> an order <i class="missed"></i> expected, did not come <span>Last 8 weeks</span></p>
    <ul>
      {#each list.rows as c (c.id)}<CafeRow cafe={c} state={c.state} />{/each}
    </ul>
  {/snippet}
</AppList>

<style>
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-2); margin: 0 0 var(--ca-space-2); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .legend span { margin-left: auto; }
  i { --torra-dot: 0.625rem; display: inline-block; width: var(--torra-dot); height: var(--torra-dot); border-radius: var(--ca-radius-pill); background: var(--ca-text-primary); }
  i.missed { background: transparent; border: var(--ca-border-width-strong) solid var(--ca-semantic-error); }
  ul { list-style: none; margin: 0; padding: 0; }
</style>
