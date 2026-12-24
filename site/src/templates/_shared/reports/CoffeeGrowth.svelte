<script lang="ts">
  import CoffeeBag from '../../torra/CoffeeBag.svelte';
  import { MONTH_NAMES, MONTHS } from '../../torra/data/cafes';
  import { coffees } from '../../torra/data/coffees';
  import { coffeeMonths } from '../../torra/data/sales';
  import MonthBars from './MonthBars.svelte';

  let { from }: { from: number } = $props();

  const LAST = 4;
  const rows = $derived(
    coffees
      .map((c) => {
        const months = coffeeMonths(c.id).slice(0, LAST + 1);
        return { coffee: c, months, change: months[LAST] - months[from] };
      })
      .sort((a, b) => b.change - a.change)
  );
  const best = $derived(rows[0]);
  const worst = $derived(rows[rows.length - 1]);
  const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
</script>

<section aria-labelledby="growth-title">
  <div class="words">
      <h2 id="growth-title">{best.coffee.name} is carrying the growth.</h2>
      <p>It went from {best.months[from]} to {best.months[LAST]} kg a month since {MONTH_NAMES[from]}.</p>
      <p>{worst.coffee.name} went the other way, {worst.months[from]} to {worst.months[LAST]} kg. It is still the biggest seller, so order less green Brazil for January.</p>
  </div>
    <ul>
      {#each rows as row (row.coffee.id)}
        <li>
          <CoffeeBag coffee={row.coffee} size="sm" />
          <span class="name">{row.coffee.name}<small>{row.months[LAST]} kg in {MONTH_NAMES[LAST]}</small></span>
          <MonthBars values={row.months} labels={MONTHS} {from} tone={row.coffee.tone} name={row.coffee.name} />
          <span class={['change', { down: row.change < 0 }]}>{signed(row.change)} kg</span>
        </li>
      {/each}
    </ul>
</section>

<style>
  @media (min-width: 1200px) {
    section { --torra-words: 20rem; display: grid; grid-template-columns: var(--torra-words) minmax(0, 1fr); gap: var(--ca-space-8); align-items: start; }
  }
  h2 { margin: 0 0 var(--ca-space-3); font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h3); line-height: 1.2; color: var(--ca-text-primary); text-wrap: balance; }
  p { max-width: var(--ca-measure); margin: 0 0 var(--ca-space-3); color: var(--ca-text-secondary); text-wrap: pretty; }
  /* The columns belong to the list, so rows line up and still give way when the text is large. */
  ul { --torra-bars: 7rem; list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: auto minmax(0, 1fr) minmax(0, var(--torra-bars)) auto; column-gap: var(--ca-space-3); }
  li { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; padding: var(--ca-space-2) 0; border-bottom: var(--ca-border-width) solid var(--ca-outline-default); }
  .name { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
  .name small { font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-regular); color: var(--ca-text-secondary); }
  .change { text-align: right; font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-lg); font-variant-numeric: tabular-nums; color: var(--ca-text-primary); white-space: nowrap; }
  .down { color: var(--ca-brand-text); }
  @media (max-width: 599.98px) {
    ul { --torra-bars: 4.5rem; column-gap: var(--ca-space-2); }
  }
  li:last-child { border-bottom: none; }
</style>
