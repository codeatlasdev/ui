<script lang="ts">
  // A drawn bag: the folded top, the body in the coffee's colour and a label with its own print.
  import type { Coffee } from './data/coffees';

  let { coffee, size = 'md' }: { coffee: Coffee; size?: 'sm' | 'md' | 'lg' } = $props();

  const PRINT = {
    rings: 'M40 50a14 14 0 1 0 .1 0M40 57a7 7 0 1 0 .1 0',
    hills: 'M22 76l12-18 8 11 6-8 10 15',
    stripes: 'M24 58h32M24 65h32M24 72h32',
    sun: 'M28 74a12 12 0 0 1 24 0zM40 56v-5M29 60l-4-4M51 60l4-4M22 74h36',
    peak: 'M22 76l14-20h8l14 20zM40 52c0-3 3-3 3-6',
    dots: 'M29 58h.1M40 58h.1M51 58h.1M29 66h.1M40 66h.1M51 66h.1M29 74h.1M40 74h.1M51 74h.1',
    waves: 'M22 59q4.500-5 9 0t9 0 9 0 9 0M22 68q4.500-5 9 0t9 0 9 0 9 0M22 77q4.500-5 9 0t9 0 9 0 9 0',
    moon: 'M46 52a14 14 0 1 0 8 22 12 12 0 0 1-8-22z',
  } as const;
</script>

<svg class="bag bag--{size}" viewBox="0 0 80 104" data-tone={coffee.tone} aria-hidden="true" focusable="false">
  <path class="body" d="M10 20h60l4 76q0 6-6 6H12q-6 0-6-6z" />
  <path class="fold" d="M14 4h52l4 16H10z" />
  <path class="crimp" d="M14 10h52" />
  <rect class="label" x="15" y="36" width="50" height="50" rx="3" />
  <path class="print" d={PRINT[coffee.pattern]} />
  <path class="rule" d="M20 30h40" />
</svg>

<style>
  .bag {
    width: var(--torra-bag-md, 4.5rem);
    height: auto;
    flex-shrink: 0;
  }
  .bag--sm { width: var(--torra-bag-sm, 2.5rem); }
  .bag--lg { width: var(--torra-bag-lg, 7.5rem); }
  .body { fill: var(--ca-cat); }
  .fold { fill: color-mix(in oklab, var(--ca-cat) 72%, var(--ca-text-primary)); }
  .crimp, .rule { stroke: var(--ca-cat-contrast); stroke-width: 1.5; stroke-dasharray: 3 3; fill: none; }
  .rule { stroke-dasharray: none; }
  .label { fill: var(--ca-surface-raised); }
  .print { fill: none; stroke: var(--ca-cat); stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
</style>
