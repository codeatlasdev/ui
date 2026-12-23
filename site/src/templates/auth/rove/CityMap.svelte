<script lang="ts">
  import { bikesIn, HOODS } from './data';

  // A drawn city. `close` frames the chosen neighbourhood instead of the whole town.
  let { selected, close = false }: { selected: string; close?: boolean } = $props();
  const chosen = $derived(HOODS.find((h) => h.value === selected));
  const label = $derived(
    chosen
      ? `Map of Aldermere with ${chosen.label} lit: ${bikesIn(chosen)} bikes at ${chosen.stations.length} stations`
      : 'Map of Aldermere: the river, the parks and the bike stations of five neighbourhoods',
  );
</script>

<svg class="rove-map" viewBox={close && chosen ? chosen.focus : '30 50 540 820'} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
  <rect x="-600" y="-300" width="1800" height="1500" class="ground" />
  <g class="park">
    <path d="M390 190q70-30 110 20t-20 90q-80 30-100-30Z" />
    <path d="M60 710q80-30 120 30t-30 120q-90 10-110-50Z" />
    <rect x="80" y="100" width="90" height="56" rx="24" />
  </g>
  <g class="street">
    <path d="M-600 190H1200M-600 270L600 240L1200 225M-600 540H1200M-600 610L250 600L600 660L1200 760M-600 760L600 750L1200 740" />
    <path d="M120-300V1200M240-300L230 420L180 1200M350-300V330L390 420L370 1200M490-300V1200" />
    <path class="avenue" d="M-600 940L60 640L300 390L600 90L900-210" />
  </g>
  <path class="river" d="M-600 300Q-100 420 90 350T330 380T620 370T1200 300" />
  <path class="rail" d="M620 470L360 520L300 900" />
  {#each HOODS as hood (hood.value)}
    <g class={['hood', { 'is-lit': hood.value === selected }]}>
      <polygon points={hood.points} />
      {#if !close || hood === chosen}
      <text x={hood.label_at[0]} y={hood.label_at[1]} text-anchor="middle" font-size="19">{hood.label}</text>
      {#each hood.stations as s (s.x)}
        <circle cx={s.x} cy={s.y} r="17" />
        <text class="count" x={s.x} y={s.y} dy="0.35em" text-anchor="middle" font-size="16">{s.bikes}</text>
      {/each}
      {/if}
    </g>
  {/each}
</svg>

<style>
  .rove-map { display: block; width: 100%; height: 100%; }
  .ground { fill: color-mix(in oklab, var(--ca-brand-main) 8%, var(--ca-surface-sunken)); }
  .park { fill: color-mix(in oklab, var(--ca-cat-3) 28%, var(--ca-surface-sunken)); }
  .street path { fill: none; stroke: var(--ca-surface-raised); stroke-width: 9; }
  .street .avenue { stroke-width: 18; }
  .river { fill: none; stroke: color-mix(in oklab, var(--ca-cat-1) 38%, var(--ca-surface-sunken)); stroke-width: 56; }
  .rail { fill: none; stroke: var(--ca-outline-strong); stroke-width: 6; stroke-dasharray: 14 8; }
  polygon { fill: transparent; stroke: var(--ca-outline-default); stroke-width: 2; stroke-dasharray: 6 6; stroke-linejoin: round; }
  text { fill: var(--ca-text-secondary); font-family: var(--ca-font-display); font-weight: var(--ca-font-weight-heading); }
  circle { fill: var(--ca-surface-raised); stroke: var(--ca-text-primary); stroke-width: 2.5; }
  .count { fill: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .is-lit polygon { fill: color-mix(in oklab, var(--ca-brand-main) 26%, transparent); stroke: var(--ca-brand-main); stroke-width: 5; stroke-dasharray: none; }
  .is-lit text { fill: var(--ca-text-primary); }
  .is-lit circle { stroke: var(--ca-brand-main); stroke-width: 6; }
</style>
