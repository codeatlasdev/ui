<script lang="ts">
  import { Button, Progress } from '@codeatlasdev/ui';
  import CoffeeBag from '../torra/CoffeeBag.svelte';
  import { cafes } from '../torra/data/cafes';
  import { BATCH_KG, type Coffee } from '../torra/data/coffees';
  import { orderedKg } from '../torra/data/orders';
  import { plural, usd } from '../torra/format';

  let { coffee, stock, onroast }: { coffee: Coffee; stock: number; onroast: () => void } = $props();

  const needed = $derived(Math.max(coffee.par, orderedKg(coffee.id)));
  const low = $derived(stock < needed);
  const buyers = $derived(cafes.filter((c) => c.sold[coffee.id]).length);
</script>

<li>
  <div class="shelf" data-tone={coffee.tone}><CoffeeBag {coffee} size="lg" /></div>
  <div class="info">
    <h2>{coffee.name}</h2>
    <p class="origin">{coffee.origin} · {coffee.process}</p>
    <p class="notes">{coffee.notes}</p>
    <p class="roast">
      <span class="beans" aria-hidden="true">
        {#each [1, 2, 3, 4, 5] as n (n)}<i class={{ on: n <= coffee.depth }}></i>{/each}
      </span>
      {coffee.roast[0].toUpperCase() + coffee.roast.slice(1)} roast · {plural(buyers, 'cafe')}
    </p>
    <div class="stock">
      <p><strong>{stock} kg</strong> <span>{low ? `short, ${needed} kg wanted` : 'on the shelf'}</span></p>
      <span class="price">{usd(coffee.price)} a kilo</span>
    </div>
    <Progress value={Math.min(stock, needed * 2)} max={needed * 2} marker={needed} meter size="sm" tone={low ? 'warning' : 'brand'} label="{coffee.name} on the shelf" />
    {#if low}
      <Button variant="filled" size="sm" onclick={onroast}>Roast {BATCH_KG} kg</Button>
    {/if}
  </div>
</li>

<style>
  li { display: flex; flex-direction: column; background: var(--ca-surface-raised); border-radius: var(--ca-radius-lg); overflow: hidden; }
  .shelf { --torra-bag-lg: 6rem; display: flex; justify-content: center; align-items: flex-end; padding: var(--ca-space-5) var(--ca-space-4) 0; background: color-mix(in oklab, var(--ca-cat) 14%, transparent); }
  .info { display: flex; flex-direction: column; flex: 1; gap: var(--ca-space-2); padding: var(--ca-space-4); }
  h2, p { margin: 0; }
  h2 { font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h4); color: var(--ca-text-primary); }
  .origin { font-size: var(--ca-font-size-body2); color: var(--ca-text-primary); }
  .notes, .roast { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .roast { display: flex; align-items: center; gap: var(--ca-space-2); }
  .beans { display: inline-flex; gap: var(--ca-space-0-5); }
  i { --torra-bean: 0.5rem; width: var(--torra-bean); height: var(--torra-bean); border-radius: var(--ca-radius-pill); background: var(--ca-outline-subtle); }
  i.on { background: var(--ca-text-primary); }
  .stock { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: var(--ca-space-2); margin-top: auto; padding-top: var(--ca-space-2); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .stock strong { font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h3); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .price { white-space: nowrap; }

  /* On a phone the bag stands beside its facts, so the shelf stays scannable. */
  @media (max-width: 599.98px) {
    li { flex-direction: row; flex-wrap: wrap; }
    .shelf { flex: 1 0 auto; align-items: center; padding: var(--ca-space-3); }
    .shelf :global(.bag) { --torra-bag-lg: 4.5rem; }
    .info { flex: 999 1 10em; min-width: 0; padding: var(--ca-space-3); }
  }
</style>
