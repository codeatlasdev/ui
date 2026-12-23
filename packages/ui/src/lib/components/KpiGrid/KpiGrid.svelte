<script lang="ts">
  /**
   * KpiGrid: a row of KpiCards (or any equal-weight tiles) that never ends on a partial row.
   *
   * `repeat(auto-fill, minmax(160px, 1fr))` ignores how many children there are, so 3 cards on a
   * 390px phone become 2 + 1 with an empty cell. KpiGrid reads the child count in CSS (`:has()`
   * quantity queries: no JS, SSR-safe) and only uses a column count that divides it evenly:
   * 3 cards are 3 across when they fit and 1 column otherwise, 4 cards are 4, then 2x2, then 1.
   * It reacts to its own width (container query), not the viewport's, so it behaves the same
   * inside a sidebar layout or a narrow card. Tiles are at least 10rem wide.
   *
   * Above 12 children no even split is useful, so it falls back to `auto-fill` and may end on a
   * partial row; use several KpiGrids if that matters.
   *
   *   <KpiGrid>
   *     <KpiCard title="Revenue" value="$112k" />
   *     <KpiCard title="Users" value="24.8k" />
   *     <KpiCard title="Orders" value="1.4k" />
   *   </KpiGrid>
   *
   * Props:
   *   gap   — number (px) | CSS gap string (default var(--ca-space-3)); the strip has none: dividers separate the cells
   *   variant — 'cards' (default): one surface per tile. 'strip': one surface for all of them, a divider between the
   *             cells, about 90px high with a number, label and one line of context (`hint`) each; 2 x 2 on a phone.
   *             Give each KpiCard a `hint` or a `trend`: a number alone says little.
   *   dense — an odd count (3, 5, 7…) keeps 2 columns from 21.5rem instead of 1, and its last tile takes
   *           the whole last row (2 + 1, 2 + 2 + 1); a width where the count divides evenly still wins (#1240)
   *   min — smallest tile width: as many columns as fit; columns — a fixed count, as `Grid`
   */
  import type { Snippet } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import Card from '../Card/Card.svelte';
  import './kpi-grid.css';
  import { layoutAttrs, type LayoutProps } from '../Layout/layout.js';

  /** Other attributes go to the root: the `<div>`, or the `Card` of `variant="strip"`. */
  interface Props extends Omit<ComponentProps<typeof Card>, 'class' | 'children' | 'gap' | 'variant' | 'flush' | 'elevation'> {
    gap?:      number | string;
    /** Odd counts keep 2 columns on a narrow container; the last tile spans the last row (#1240). */
    dense?:    boolean;
    /** Smallest tile width (`'11.5rem'`): as many equal columns as fit, whatever the tile count. */
    min?:      string;
    /** A fixed column count, as `Grid`: `6` or `{ base: 2, lg: 6 }` (viewport breakpoints). Wins over `min`. */
    columns?:  LayoutProps['columns'];
    /** `'cards'` (default) or `'strip'`: one surface, the cells separated by dividers. */
    variant?:  'cards' | 'strip';
    class?:    string;
    children?: Snippet;
  }

  let { gap, dense = false, min, columns, variant = 'cards', class: className = '', children, ...rest }: Props = $props();

  const style = $derived(
    [
      rest.style,
      gap === undefined ? '' : `--kpi-gap:${typeof gap === 'number' ? `${gap}px` : gap}`,
      min === undefined ? '' : `--ca-kpi-grid-min:${min}`,
    ]
      .filter(Boolean)
      .join(';') || undefined
  );
  const tracks = $derived(
    columns !== undefined ? layoutAttrs({ columns }) : { [min === undefined ? 'data-auto' : 'data-min']: '' }
  );
</script>

{#if variant === 'strip'}
  <Card {...rest} flush elevation={3} class="ca-kpi-grid ca-kpi-grid--strip {className}" {style}>
    <div class="ca-kpi-grid__grid" {...tracks}>
      {@render children?.()}
    </div>
  </Card>
{:else}
  <div {...rest} class={['ca-kpi-grid', className, { 'ca-kpi-grid--dense': dense }]} {style}>
    <div class="ca-kpi-grid__grid" {...tracks}>
      {@render children?.()}
    </div>
  </div>
{/if}
