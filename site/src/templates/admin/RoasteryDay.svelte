<script lang="ts">
  import { cafe } from '../torra/data/cafes';
  import { BATCH_KG, coffee } from '../torra/data/coffees';
  import { batches, orders } from '../torra/data/orders';
  import { longDay, TODAY } from '../torra/format';

  // The door board at opening time: the sun coming up, then today's drum in the order it happens.
  const order = orders[0];
  const day = [
    { at: '06:00', what: 'Doors open, drum warming', note: '' },
    ...batches.map((b) => ({ at: b.at, what: coffee(b.coffee).name, note: `${BATCH_KG} kg in the drum` })),
    { at: '14:00', what: 'Courier', note: `Order ${order.no} to ${cafe(order.cafe).name}` },
  ];
</script>

<section class="day" aria-labelledby="day-title">
  <svg viewBox="0 0 400 130" aria-hidden="true">
    <path class="sun" d="M130 112a70 70 0 0 1 140 0Z" />
    <path class="line" d="M200 14v14M118 40l11 11M282 40l-11 11M92 92h20M288 92h20M8 112h384M60 127h90M250 127h90" />
    <path class="line" d="M178 82q-12-12 0-24t0-24M222 82q-12-12 0-24t0-24" />
  </svg>
  <h2 id="day-title">{longDay(TODAY)}</h2>
  <ol>
    {#each day as slot (slot.at)}
      <li>
        <time>{slot.at}</time>
        <div>
          <span>{slot.what}</span>
          {#if slot.note}<small>{slot.note}</small>{/if}
        </div>
      </li>
    {/each}
  </ol>
</section>

<style>
  .day {
    --day-width: calc(var(--ca-space-unit) * 112);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: var(--ca-space-6);
    padding: var(--ca-space-10);
    overflow-y: auto;
    background: var(--ca-brand-fill);
    color: var(--ca-brand-contrast);
  }
  /* Before sunrise: the same panel turns to embers, not to a bright block beside a dark form. */
  :global(.dark) .day { background: color-mix(in oklab, var(--ca-brand-main) 20%, var(--ca-surface-sunken)); color: var(--ca-text-primary); }
  :global(.dark) .day .sun { fill: var(--ca-brand-main); }
  :global(.dark) .day li { background: color-mix(in oklab, var(--ca-text-primary) 7%, transparent); }
  svg, h2, ol { width: 100%; max-width: var(--day-width); flex: none; }
  .sun { fill: currentColor; }
  .line { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; }
  h2 { margin: 0; color: inherit; font-family: var(--ca-font-display); font-size: var(--ca-font-size-h2); line-height: var(--ca-line-height-tight); }
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ca-space-2); }
  li { display: flex; align-items: baseline; gap: var(--ca-space-5); padding: var(--ca-space-3) var(--ca-space-4); border-radius: var(--ca-radius-lg); background: color-mix(in oklab, var(--ca-brand-contrast) 10%, transparent); }
  time { font-family: var(--ca-font-display); font-size: var(--ca-font-size-h3); font-variant-numeric: tabular-nums; }
  li div { display: flex; flex-direction: column; min-width: 0; }
  li span { font-size: var(--ca-font-size-lg); font-weight: var(--ca-font-weight-semibold); }
  small { font-size: var(--ca-font-size-body2); }
</style>
