<script lang="ts">
  // The shelf: every coffee as its bag, with how much is left and a batch one tap away.
  import { AppList, FilterGroup, toast } from '@codeatlasdev/ui';
  import type { UseListStateReturn } from '@codeatlasdev/ui';
  import { BATCH_KG, type Coffee, coffees } from '../torra/data/coffees';
  import { orderedKg } from '../torra/data/orders';
  import CoffeeCard from './CoffeeCard.svelte';

  const roastOpts = [{ value: 'light', label: 'Light' }, { value: 'medium', label: 'Medium' }, { value: 'dark', label: 'Dark' }];

  let extra = $state<Record<string, number>>({});
  const stock = (c: Coffee) => c.stock + (extra[c.id] ?? 0);
  const onShelf = $derived(coffees.reduce((sum, c) => sum + stock(c), 0));
  const short = $derived(coffees.filter((c) => stock(c) < Math.max(c.par, orderedKg(c.id))));

  function roast(c: Coffee) {
    extra[c.id] = (extra[c.id] ?? 0) + BATCH_KG;
    toast.success(`${BATCH_KG} kg of ${c.name} on the shelf`, {
      action: { label: 'Undo', onClick: () => (extra[c.id] -= BATCH_KG) },
    });
  }
</script>

<AppList
  title="Coffees"
  description="{onShelf} kg on the shelf. {short.length ? `${short.map((c) => c.name).join(', ')} needs a batch.` : 'Nothing needs a batch.'}"
  data={coffees}
  searchKeys={['name', 'origin', 'notes']}
  searchPlaceholder="Search by name, origin or taste"
>
  {#snippet filters(list: UseListStateReturn<Coffee>)}
    <FilterGroup options={roastOpts} value={list.filters['roast'] ?? 'all'} onchange={(v) => list.setFilter('roast', v)} />
  {/snippet}

  {#snippet children(list: UseListStateReturn<Coffee>)}
    <ul>
      {#each list.rows as c (c.id)}
        <CoffeeCard coffee={c} stock={stock(c)} onroast={() => roast(c)} />
      {/each}
    </ul>
  {/snippet}
</AppList>

<style>
  ul {
    --torra-card-min: 17rem;
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--torra-card-min), 100%), 1fr));
    gap: var(--ca-space-4);
  }
</style>
