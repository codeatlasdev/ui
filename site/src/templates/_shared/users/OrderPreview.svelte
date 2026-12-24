<script lang="ts">
  // The label that goes on the box, and what this standing order means for the roastery.
  import CoffeeBag from '../../torra/CoffeeBag.svelte';
  import type { Coffee } from '../../torra/data/coffees';
  import Mark from '../../torra/Mark.svelte';
  import { addDays, longDay, usd } from '../../torra/format';

  interface Props { name: string; area: string; contact: string; coffee: Coffee; kg: number; every: number }
  let { name, area, contact, coffee, kg, every }: Props = $props();

  const FIRST = '2026-12-24';
  const perMonth = $derived(Math.round((kg * 28) / every));
</script>

<figure aria-label="Delivery label preview">
  <header><Mark size={32} /><span>Torra, roasted in Portland</span></header>
  <p class="to">{name.trim() || 'Cafe name'}</p>
  <p class="sub">{contact.trim() || 'Who orders'} · {area.trim() || 'Neighbourhood'}</p>
  <div class="bag">
    <CoffeeBag {coffee} />
    <p><strong>{kg} kg</strong>{coffee.name}</p>
  </div>
  <dl>
    <div><dt>First delivery</dt><dd>{longDay(FIRST)}</dd></div>
    <div><dt>Then</dt><dd>{longDay(addDays(FIRST, every))}</dd></div>
    <div><dt>In four weeks</dt><dd>{perMonth} kg, {usd(perMonth * coffee.price)}</dd></div>
  </dl>
  {#if kg > coffee.stock}
    <p class="warn" role="status">More than the {coffee.stock} kg on the shelf. A batch goes on the plan first.</p>
  {/if}
</figure>

<style>
  figure { margin: 0; display: flex; flex-direction: column; gap: var(--ca-space-3); padding: var(--ca-space-5); background: var(--ca-surface-raised); border-radius: var(--ca-radius-lg); }
  header { display: flex; align-items: center; gap: var(--ca-space-2); padding-bottom: var(--ca-space-3); border-bottom: var(--ca-border-width) dashed var(--ca-outline-strong); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  p { margin: 0; }
  .to { font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h2); line-height: var(--ca-line-height-tight); color: var(--ca-text-primary); overflow-wrap: anywhere; }
  .sub, .warn { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .warn { color: var(--ca-text-primary); font-weight: var(--ca-font-weight-semibold); }
  .bag { display: flex; align-items: center; gap: var(--ca-space-4); }
  .bag p { display: flex; flex-direction: column; color: var(--ca-text-secondary); }
  .bag strong { font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h3); color: var(--ca-text-primary); }
  dl { margin: 0; }
  dl div { display: flex; justify-content: space-between; gap: var(--ca-space-3); padding: var(--ca-space-2) 0; border-top: var(--ca-border-width) solid var(--ca-outline-subtle); font-size: var(--ca-font-size-body2); }
  dt { color: var(--ca-text-secondary); }
  dd { margin: 0; text-align: right; color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
</style>
