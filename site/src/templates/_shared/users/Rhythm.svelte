<script lang="ts">
  // Eight weeks on a line: a dot per order, a hollow one where an order was expected and did not come.
  import { type Cafe } from '../../torra/data/cafes';
  import { dueOn } from '../../torra/data/rhythm';
  import { addDays, daysBetween, shortDay, TODAY } from '../../torra/format';

  let { cafe }: { cafe: Cafe } = $props();

  const SPAN = 56;
  const x = (iso: string) => 6 + ((SPAN - daysBetween(iso, TODAY)) / SPAN) * 188;
  // A new cafe has no orders before its first one.
  const count = $derived(cafe.since === 'Dec 2026' ? 2 : Math.floor((SPAN - daysBetween(cafe.lastOrder, TODAY)) / cafe.every) + 1);
  const orders = $derived(Array.from({ length: count }, (_, i) => addDays(cafe.lastOrder, -i * cafe.every)));
  const missed = $derived.by(() => {
    const list: string[] = [];
    for (let day = dueOn(cafe); daysBetween(day, TODAY) > 0; day = addDays(day, cafe.every)) list.push(day);
    return list;
  });
</script>

<svg viewBox="0 0 200 16" role="img" aria-label="{orders.length} orders in 8 weeks{missed.length ? `, one expected on ${shortDay(missed[0])} did not come` : ''}">
  <path d="M0 8H200" />
  {#each orders as day (day)}<circle class="order" cx={x(day)} cy="8" r="4.5" />{/each}
  {#each missed as day (day)}<circle class="missed" cx={x(day)} cy="8" r="4.5" />{/each}
</svg>

<style>
  svg { --torra-rhythm-w: 15rem; display: block; width: 100%; max-width: var(--torra-rhythm-w); }
  path { stroke: var(--ca-outline-default); }
  .order { fill: var(--ca-text-primary); }
  .missed { fill: var(--ca-surface-base); stroke: var(--ca-semantic-error); stroke-width: 2; }
</style>
