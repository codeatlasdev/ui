<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';
  import { type BrandDefinition, rankGlyphs } from '../../brand-model.js';

  /**
   * PrintMark: the brand's bars as a loader. Each bar grows from the bottom (`scaleY` 0 to 1 by 40% of a 1.6 s
   * cycle), holds until 72% and disappears, one after the other (0.12 s apart); under `prefers-reduced-motion:
   * reduce` the finished mark is shown, still. Only CSS: it works with no JavaScript.
   *
   *   <PrintMark brand={brand} size={48} label="Loading orders" />
   *
   * With `label` it is `role="img"` with that name; without it, `aria-hidden`.
   */
  interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'class' | 'viewBox' | 'role' | 'aria-label' | 'aria-hidden' | 'focusable' | 'xmlns'> {
    /** The brand from `defineBrand`; its `bar` glyphs are drawn. */
    brand: BrandDefinition;
    /** Width: a number is px, a string is any CSS length. */
    size?: number | string;
    /** Accessible name: gives the SVG `role="img"`. Without it the loader is decorative (`aria-hidden`). */
    label?: string;
    class?: string;
  }

  let { brand, size = 32, label, class: className = '', style, ...rest }: Props = $props();

  let bars = $derived(rankGlyphs(brand).filter((g) => g.role === 'bar'));
</script>

<svg {...rest}
  class="ca-print-mark {className}"
  viewBox={brand.mark.viewBox}
  style="--ca-print-mark-size:{typeof size === 'number' ? `${size}px` : size};{style ?? ''}"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
  focusable="false"
  xmlns="http://www.w3.org/2000/svg"
>
  {#each bars as g (g.order)}
    <path
      class="ca-print-mark__bar"
      data-role="bar"
      data-order={g.order}
      style="--ca-glyph-rank:{g.rank}"
      fill-rule={g.fillRule}
      d={g.d}
    />
  {/each}
</svg>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-print-mark {
      display: inline-block;
      flex-shrink: 0;
      width: var(--ca-print-mark-size, 2rem);
      height: auto;
    }
    .ca-print-mark__bar {
      fill: var(--ca-brand-main);
      transform-box: fill-box;
      transform-origin: bottom;
    }
    @media (prefers-reduced-motion: no-preference) {
      .ca-print-mark__bar {
        animation: ca-print-bar 1600ms linear infinite backwards;
        animation-delay: calc(var(--ca-glyph-rank) * 120ms);
      }
    }
    @keyframes ca-print-bar {
      0%        { transform: scaleY(0); opacity: 1; }
      40%, 72%  { transform: scaleY(1); opacity: 1; }
      100%      { transform: scaleY(1); opacity: 0; }
    }
}
</style>
