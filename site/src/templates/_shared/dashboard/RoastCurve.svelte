<script lang="ts">
  // Bean temperature over the roast: it falls when the green beans go in, turns and climbs to the drop.
  let { depth, label }: { depth: number; label: string } = $props();

  // Darker coffees stay longer and end hotter.
  const end = $derived({ x: 232 + depth * 16, y: 44 - depth * 6 });
  const path = $derived(`M8 34C24 96 40 112 62 108C110 100 160 ${end.y + 34} ${end.x} ${end.y}`);
  const drop = $derived(`at ${8 + depth} min, ${198 + depth * 5} °C`);
</script>

<figure>
  <svg viewBox="0 0 320 128" role="img" aria-label="Roast profile of {label}: drop at {drop}">
    <path class="axis" d="M8 120H312" />
    <path class="area" d="{path}V120H8Z" />
    <path class="curve" d={path} />
    <path class="mark" d="M160 {end.y + 46}V120" />
    <circle class="dot" cx={end.x} cy={end.y} r="5" />
  </svg>
  <figcaption><span>Beans in</span><span>First crack at 7 min 45 s</span><span>Drop {drop}</span></figcaption>
</figure>

<style>
  figure { margin: 0; }
  svg { display: block; width: 100%; height: auto; }
  path { fill: none; stroke-linecap: round; }
  .axis { stroke: var(--ca-outline-default); stroke-width: 1; }
  .area { fill: color-mix(in oklab, var(--ca-brand-main) 12%, transparent); }
  .curve { stroke: var(--ca-brand-main); stroke-width: 3; }
  .mark { stroke: var(--ca-text-secondary); stroke-width: 1; stroke-dasharray: 3 4; }
  .dot { fill: var(--ca-brand-main); }
  figcaption { display: flex; justify-content: space-between; gap: var(--ca-space-2); font-size: var(--ca-font-size-caption); font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }
</style>
