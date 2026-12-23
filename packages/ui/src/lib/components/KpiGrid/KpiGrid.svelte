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

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /*
     * Column count by child count. For n children the even layouts are the divisors of n, and c
     * columns need c tiles of 10rem plus (c - 1) gaps of up to 1.5rem. Tiers run narrow to wide, so
     * the widest column count that fits and divides n wins by source order. `:global()` keeps the
     * child part of each selector unscoped: the children are other components' roots.
     */
    :global(.ca-kpi-grid) {
      container-type: inline-size;
      width: 100%;
      min-width: 0;
      --kpi-gap: var(--ca-space-3);
      --ca-kpi-grid-auto-min: 10rem;
    }

    .ca-kpi-grid__grid {
      display: grid;
      gap: var(--kpi-gap);
    }
    .ca-kpi-grid__grid[data-auto] { grid-template-columns: minmax(var(--kpi-min), 1fr); }
    .ca-kpi-grid__grid[data-min] { grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--ca-kpi-grid-min)), 1fr)); }

    /* A KpiCard never ends a number: its number is one unbreakable word (#1157), so under a larger text size or the
       text spacing of WCAG 1.4.12 the tile grows to hold it (the page scrolls sideways) instead of cutting its digits
       (#1657). Other tiles keep the old rule: they shrink to their track. */
    .ca-kpi-grid__grid { --kpi-min: 0px; }
    .ca-kpi-grid__grid:has(> :global(.ca-kpi)) { --kpi-min: min-content; }
    .ca-kpi-grid__grid > :global(*) { min-width: var(--kpi-min); }

    /* More than 12: no useful even split */
    .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(13))) {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr));
    }

    @container (min-width: 21.5rem) {
      .ca-kpi-grid__grid[data-auto]:where(:not(:has(> :global(:nth-child(13))))):has(> :global(:nth-child(even):last-child)) {
        grid-template-columns: repeat(2, minmax(var(--kpi-min), 1fr));
      }
    }
    /* Two across on a phone: a smaller number, and a pair whose numbers still do not fit takes a row each (#2237). */
    @container (min-width: 21.5rem) and (max-width: 32.98rem) {
      .ca-kpi-grid__grid:has(> :global(.ca-kpi:nth-child(even):last-child)) { display: flex; flex-wrap: wrap; }
      .ca-kpi-grid__grid:has(> :global(.ca-kpi:nth-child(even):last-child)) > :global(*) { flex: 1 1 calc((100% - var(--kpi-gap)) / 2); --ca-card-padding: var(--ca-space-4); }
      .ca-kpi-grid__grid > :global(.ca-kpi) :global(.ca-stat) { --ca-stat-value-size: var(--ca-font-size-h4); }
    }

    /* #2537: 5, 7 and 11 tiles have no even split until very wide: fill columns instead of stacking. A later tier that
       divides the count still wins. */
    @container (min-width: 40rem) {
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(5):last-child)) {
        grid-template-columns: repeat(auto-fill, minmax(max(var(--ca-kpi-grid-auto-min), calc((100% - 2 * var(--kpi-gap)) / 3)), 1fr));
      }
      /* 4 + 3 and 4 + 4 + 3, never one tile alone. */
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(7):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(11):last-child)) {
        grid-template-columns: repeat(auto-fill, minmax(max(var(--ca-kpi-grid-auto-min), calc((100% - 3 * var(--kpi-gap)) / 4)), 1fr));
      }
    }

    /* Dense inside a narrow card (a 390px phone): two across while their numbers fit, one each when not. */
    @container (min-width: 17rem) and (max-width: 21.49rem) {
      .ca-kpi-grid--dense .ca-kpi-grid__grid[data-auto] { display: flex; flex-wrap: wrap; }
      .ca-kpi-grid--dense .ca-kpi-grid__grid[data-auto] > :global(*) { flex: 1 1 calc((100% - var(--kpi-gap)) / 2); --ca-card-padding: var(--ca-space-3); }
      .ca-kpi-grid--dense .ca-kpi-grid__grid > :global(.ca-kpi) :global(.ca-stat) { --ca-stat-value-size: var(--ca-font-size-h4); }
    }

    /* Dense: an odd count up to 11 keeps 2 columns, its last tile across the last row; a later tier that divides the count
       (3 and 9 at 33rem, 5 at 56rem, 7 at 79rem) puts it back: `:where()` keeps the specificity of the count tiers. */
    @container (min-width: 21.5rem) {
      :global(:where(.ca-kpi-grid--dense)) .ca-kpi-grid__grid[data-auto]:where(:not(:has(> :global(:nth-child(13))))):has(> :global(:nth-child(odd):last-child)) {
        grid-template-columns: repeat(2, minmax(var(--kpi-min), 1fr));
      }
      :global(:where(.ca-kpi-grid--dense)) .ca-kpi-grid__grid[data-auto]:where(:not(:has(> :global(:nth-child(13))))) > :global(:nth-child(odd):last-child) {
        grid-column: 1 / -1;
      }
    }

    @container (min-width: 33rem) {
      .ca-kpi-grid--dense .ca-kpi-grid__grid[data-auto] > :global(:nth-child(3):last-child),
      .ca-kpi-grid--dense .ca-kpi-grid__grid[data-auto] > :global(:nth-child(9):last-child) {
        grid-column: auto;
      }
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(3):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(6):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(9):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(12):last-child)) {
        grid-template-columns: repeat(3, minmax(var(--kpi-min), 1fr));
      }
    }

    @container (min-width: 52rem) {
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(4):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(8):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(12):last-child)) {
        grid-template-columns: repeat(4, minmax(var(--kpi-min), 1fr));
      }
    }

    @container (min-width: 56rem) {
      .ca-kpi-grid--dense .ca-kpi-grid__grid[data-auto] > :global(:nth-child(5):last-child) {
        grid-column: auto;
      }
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(5):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(10):last-child)) {
        grid-template-columns: repeat(5, minmax(var(--kpi-min), 1fr));
      }
    }

    @container (min-width: 67.5rem) {
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(6):last-child)),
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(12):last-child)) {
        grid-template-columns: repeat(6, minmax(var(--kpi-min), 1fr));
      }
    }

    @container (min-width: 79rem) {
      .ca-kpi-grid--dense .ca-kpi-grid__grid[data-auto] > :global(:nth-child(7):last-child) {
        grid-column: auto;
      }
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(7):last-child)) {
        grid-template-columns: repeat(7, minmax(var(--kpi-min), 1fr));
      }
    }

    @container (min-width: 90.5rem) {
      .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(8):last-child)) {
        grid-template-columns: repeat(8, minmax(var(--kpi-min), 1fr));
      }
    }
    /*
     * Strip (2 to 8 cells): one surface (the Card root), cells with a divider on their start and top edges. The grid is pulled
     * one border up and left, so the first row and column hide their divider under the Card's clip: only the
     * lines between cells show, whatever the column count. Cells are tiles of at least 9rem, so 4 fit 2 x 2 on a
     * phone. An odd count keeps 2 columns and its last cell takes the whole last row.
     */
    :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid {
      gap: 0;
      margin-block-start: calc(-1 * var(--ca-border-width));
      margin-inline-start: calc(-1 * var(--ca-border-width));
    }
    :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid > :global(*) {
      border-block-start: var(--ca-border-width) solid var(--ca-outline-default);
      border-inline-start: var(--ca-border-width) solid var(--ca-outline-default);
    }
    /* The cells are the surface's own cards, flattened: no fill, shadow, radius or border of their own. */
    :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid > :global(.ca-card) {
      --ca-card-padding: var(--ca-space-3) var(--ca-space-4);
      --ca-card-shadow: none;
      --ca-card-radius: 0;
      background: none;
    }
    :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid > :global(.ca-kpi) :global(.ca-stat) {
      --ca-stat-value-size: var(--ca-font-size-h4);
      --ca-stat-gap: var(--ca-space-1);
    }
    @container (min-width: 17rem) {
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(2))) {
        grid-template-columns: repeat(2, minmax(var(--kpi-min), 1fr));
      }
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto] > :global(:nth-child(odd):last-child:not(:first-child)) {
        grid-column: 1 / -1;
      }
    }
    @container (min-width: 30rem) {
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(3):last-child)),
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(6):last-child)),
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(9):last-child)) {
        grid-template-columns: repeat(3, minmax(var(--kpi-min), 1fr));
      }
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto] > :global(:nth-child(3):last-child) { grid-column: auto; }
    }
    @container (min-width: 38rem) {
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(4):last-child)),
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(8):last-child)) {
        grid-template-columns: repeat(4, minmax(var(--kpi-min), 1fr));
      }
    }
    @container (min-width: 46rem) {
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(5):last-child)),
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(10):last-child)) {
        grid-template-columns: repeat(5, minmax(var(--kpi-min), 1fr));
      }
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto] > :global(:nth-child(5):last-child) { grid-column: auto; }
    }
    @container (min-width: 54rem) {
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(6):last-child)) {
        grid-template-columns: repeat(6, minmax(var(--kpi-min), 1fr));
      }
    }
    @container (min-width: 62rem) {
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto]:has(> :global(:nth-child(7):last-child)) {
        grid-template-columns: repeat(7, minmax(var(--kpi-min), 1fr));
      }
      :global(.ca-kpi-grid--strip) .ca-kpi-grid__grid[data-auto] > :global(:nth-child(7):last-child) { grid-column: auto; }
    }
}
</style>
