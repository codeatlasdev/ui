<script lang="ts">
  import type { TradeId } from './data';

  // A drawn sample of work: one picture language per trade, three compositions each.
  let { trade, n }: { trade: TradeId; n: 0 | 1 | 2 } = $props();
</script>

<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid meet" class="folio-art" aria-hidden="true">
  <rect x="-200" y="-100" width="520" height="290" class="paper" />
  {#if trade === 'illustrator'}
    {#if n === 0}
      <circle cx="82" cy="30" r="17" class="accent" /><path d="M-200 190V84Q-90 40 0 74Q32 38 62 66T120 58T320 70V190Z" class="ink" /><path d="M30 66V26M30 44q-14-2-16-16q14 0 16 16M30 34q12-3 14-15q-13 1-14 15" class="line" />
    {:else if n === 1}
      <path d="M36 22h48l6 68H30Z" class="accent" /><path d="M46 22q2-16 14-16t14 16" class="line" /><ellipse cx="60" cy="55" rx="15" ry="11" class="paper" />
    {:else}
      <circle cx="40" cy="45" r="28" class="ink" /><circle cx="40" cy="45" r="9" class="accent" /><path d="M72 70V20l30-8v48" class="line" /><circle cx="66" cy="70" r="7" class="accent" /><circle cx="96" cy="60" r="7" class="accent" />
    {/if}
  {:else if trade === 'photographer'}
    <rect x="-200" y={n === 2 ? -100 : 52} width="520" height="290" class="ink" />
    <circle cx={n === 0 ? 42 : n === 1 ? 88 : 60} cy={n === 2 ? 36 : 40} r={n === 2 ? 20 : 22} class="accent" />
    {#if n === 2}<path d="M24 90q4-32 36-32t36 32Z" class="paper" />{:else}<path d="M-200 68h520M14 76h60M50 83h56" class="line" />{/if}
    <path d="M8 18V8h10M112 72v10h-10" class="line" />
  {:else if trade === 'writer'}
    <rect x="14" y="12" width={n === 1 ? 44 : 68} height="12" class="accent" />
    <path d="M14 38h92M14 50h80M14 62h88M14 74h{n * 18 + 30}" class="line" />
    <circle cx="100" cy="18" r={n === 2 ? 12 : 6} class="ink" />
  {:else}
    <rect x="12" y="12" width="96" height="70" class="line" /><path d="M12 24h96" class="line" />
    <rect x={n === 1 ? 62 : 20} y="32" width="38" height="42" class="accent" />
    <path d={n === 1 ? 'M20 36h32M20 48h24M20 60h30' : 'M66 36h34M66 48h24M66 60h30'} class="line" />
    {#if n === 2}<circle cx="39" cy="53" r="11" class="paper" />{/if}
  {/if}
</svg>

<style>
  .folio-art { display: block; width: 100%; height: 100%; }
  .paper { fill: var(--ca-surface-sunken); }
  .ink { fill: color-mix(in oklab, var(--folio-accent) 28%, var(--ca-surface-sunken)); }
  .accent { fill: var(--folio-accent); }
  .line { fill: none; stroke: var(--ca-text-primary); stroke-width: var(--ca-border-width-medium); stroke-linecap: round; vector-effect: non-scaling-stroke; }
</style>
