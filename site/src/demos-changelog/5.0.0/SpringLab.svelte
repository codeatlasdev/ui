<script lang="ts">
  // The eight named springs, drawn from `springPosition` (the exact solution of each spring) and played with
  // `springCurve` (the same curve sampled into CSS `linear()`). Under reduced motion `springCurve` returns 0 ms, so
  // the dot jumps to the end: the same rule every component that uses a spring follows.
  import { Button } from '@codeatlasdev/ui';
  import { springCurve, springPosition, springs, springSettle, type SpringName } from '@codeatlasdev/ui';

  const NAMES = Object.keys(springs) as SpringName[];
  const W = 220;
  const H = 72;
  const PAD = 10;

  // One path per spring, over the same 900 ms window so the curves compare; the dashed line is the target.
  const curves = NAMES.map((name) => {
    const settle = springSettle(name);
    let peak = 0;
    const pts: string[] = [];
    for (let ms = 0; ms <= 900; ms += 6) {
      const y = springPosition(name, ms);
      peak = Math.max(peak, y);
      pts.push(`${ms === 0 ? 'M' : 'L'}${((ms / 900) * W).toFixed(1)} ${(H - PAD - y * (H - 2 * PAD) * 0.74).toFixed(1)}`);
    }
    return { name, d: pts.join(' '), settle, overshoot: Math.max(0, Math.round((peak - 1) * 100)) };
  });
  const targetY = H - PAD - (H - 2 * PAD) * 0.74;

  let dots = $state<HTMLElement[]>([]);
  let playing = $state(false);

  function play() {
    playing = true;
    const runs = dots.map((dot, i) => {
      const { easing, duration } = springCurve(NAMES[i] as SpringName);
      const travel = (dot.parentElement?.clientWidth ?? 0) - dot.offsetWidth;
      return dot.animate([{ translate: '0 0' }, { translate: `${travel}px 0` }], { duration, easing, fill: 'forwards' })
        .finished;
    });
    Promise.allSettled(runs).then(() => (playing = false));
  }
</script>

<div class="sl">
  <ul class="sl__grid">
    {#each curves as c, i (c.name)}
      <li class="sl__item">
        <div class="sl__head">
          <code>{c.name}</code>
          <span class="sl__meta">{c.settle} ms{c.overshoot ? `, ${c.overshoot}% past` : ', no overshoot'}</span>
        </div>
        <svg viewBox="0 0 {W} {H}" class="sl__plot" role="img" aria-label="{c.name}: settles in {c.settle} ms{c.overshoot ? `, overshoots ${c.overshoot}%` : ''}">
          <line x1="0" x2={W} y1={targetY} y2={targetY} class="sl__target" />
          <path d={c.d} class="sl__curve" />
        </svg>
        <div class="sl__track"><span class="sl__dot" bind:this={dots[i]}></span></div>
      </li>
    {/each}
  </ul>
  <Button size="sm" variant="outlined" onclick={play} disabled={playing}>Play all eight</Button>
</div>

<style>
  .sl {
    display: grid;
    gap: var(--ca-space-4);
    justify-items: start;
    inline-size: 100%;
  }
  .sl__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
    gap: var(--ca-space-5) var(--ca-space-4);
    inline-size: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .sl__item {
    display: grid;
    gap: var(--ca-space-2);
    min-inline-size: 0;
  }
  .sl__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--ca-space-1) var(--ca-space-2);
  }
  .sl__head code {
    font-family: var(--ca-font-mono);
    font-weight: var(--ca-font-weight-semibold);
  }
  .sl__meta {
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    font-variant-numeric: tabular-nums;
  }
  .sl__plot {
    display: block;
    inline-size: 100%;
    block-size: auto;
    overflow: visible;
  }
  .sl__target {
    stroke: var(--ca-outline-strong);
    stroke-dasharray: 3 4;
  }
  .sl__curve {
    fill: none;
    stroke: var(--ca-brand-main);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .sl__track {
    position: relative;
    block-size: 0.75rem;
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-sunken);
  }
  .sl__dot {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: 0.75rem;
    border-radius: var(--ca-radius-pill);
    background: var(--ca-text-primary);
  }
</style>
