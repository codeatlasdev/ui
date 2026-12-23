<script lang="ts">
  import { DAYS, LEVELS, TODAY } from './data';

  // The month's balance drawn as a water level: solid up to today, dashed where only bills are known.
  const W = 400;
  const H = 110;
  const top = Math.max(...LEVELS) * 1.08;
  const x = (day: number) => (day / DAYS) * W;
  const y = (v: number) => H - (v / top) * H;
  const line = (from: number, to: number) =>
    LEVELS.slice(from, to + 1)
      .map((v, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(1)} ${y(v).toFixed(1)}`)
      .join('');
  const past = line(0, TODAY);
</script>

<figure class="tide-water">
  <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img"
    aria-label="Balance through December: up with the salary on the 1st, down with rent on the 2nd, then slowly lower. Dashed after today: the electricity bill on the 28th">
    <path d="{past}L{x(TODAY)} {H}L0 {H}Z" class="tide-water__fill" />
    <path d={past} class="tide-water__line" />
    <path d={line(TODAY, DAYS)} class="tide-water__line tide-water__line--ahead" />
    <path d="M{x(TODAY)} 0V{H}" class="tide-water__today" />
  </svg>
  <figcaption><span>1 Dec</span><span class="tide-water__now">Today, 23</span><span>31</span></figcaption>
</figure>

<style>
  .tide-water { --tide-water-h: calc(var(--ca-space-unit) * 28); margin: 0; }
  svg { display: block; width: 100%; height: var(--tide-water-h); }
  .tide-water__fill { fill: color-mix(in oklab, var(--ca-brand-main) 22%, transparent); }
  .tide-water__line {
    fill: none;
    stroke: var(--ca-brand-main);
    stroke-width: var(--ca-border-width-medium);
    vector-effect: non-scaling-stroke;
  }
  .tide-water__line--ahead { stroke-dasharray: 4 4; }
  .tide-water__today { stroke: var(--ca-outline-strong); stroke-width: var(--ca-border-width); vector-effect: non-scaling-stroke; }
  figcaption {
    display: flex;
    justify-content: space-between;
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
    margin-top: var(--ca-space-1);
    font-variant-numeric: tabular-nums;
  }
  /* The label sits under its line: day 23 of 31. */
  .tide-water__now { margin-inline-start: 47%; color: var(--ca-text-primary); }
</style>
