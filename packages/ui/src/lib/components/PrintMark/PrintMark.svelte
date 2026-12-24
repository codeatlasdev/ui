<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';
  import type { GlyphSize } from '../../types.js';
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
    /** Width: `sm` (24px), `md` (32px), `lg` (48px), a number of pixels or a length with its unit. The height follows the mark. @default "md" */
    size?: GlyphSize;
    /** Accessible name: gives the SVG `role="img"`. Without it the loader is decorative (`aria-hidden`). */
    label?: string;
    class?: string;
  }

  let { brand, size = 'md', label, class: className = '', style, ...rest }: Props = $props();

  let bars = $derived(rankGlyphs(brand).filter((g) => g.role === 'bar'));
</script>

<svg {...rest}
  class="ca-print-mark {className}"
  viewBox={brand.mark.viewBox}
  data-size={size}
  style="--ca-print-mark-size:{+size ? `${size}px` : size};{style ?? ''}"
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
    /* A word that is not a length falls back to 32px here, instead of filling the container (#2688). */
    @property --ca-print-mark-size {
      syntax: '<length>';
      inherits: false;
      initial-value: 32px;
    }
    .ca-print-mark {
      display: inline-block;
      flex-shrink: 0;
      width: var(--ca-print-mark-size);
      height: auto;
    }
    .ca-print-mark[data-size='sm'] { width: var(--ca-space-6); }
    .ca-print-mark[data-size='lg'] { width: var(--ca-space-12); }
    .ca-print-mark__bar {
      fill: var(--ca-brand-main);
      transform-box: fill-box;
      transform-origin: bottom;
    }
    @media (prefers-reduced-motion: no-preference) {
      .ca-print-mark__bar {
        animation: ca-print-bar var(--ca-print-mark-bar-duration, 1600ms) linear infinite backwards;
        animation-delay: calc(var(--ca-glyph-rank) * var(--ca-print-mark-bar-delay, 120ms));
      }
    }
    @keyframes ca-print-bar {
      0%        { transform: scaleY(0); opacity: 1; }
      40%, 72%  { transform: scaleY(1); opacity: 1; }
      100%      { transform: scaleY(1); opacity: 0; }
    }
}
</style>
