<script lang="ts" module>
  export interface RankedBarItem {
    label: string;
    value: number;
    /** A CSS colour for this bar. Wins over `colors`. */
    color?: string;
  }
</script>

<script lang="ts">
  /**
   * RankedBar: a ranking where every row is `label · bar · number`: the number is always written, the bar
   * only compares. Rows keep their order (sort before passing them). Bars use the chart palette
   * (`@codeatlasdev/ui/charts`) and each row stays on one line down to 360px while its label fits: a longer label wraps and the row grows.
   *
   *   <RankedBar label="Leads by source" items={[{ label: 'Instagram', value: 120 }, { label: 'Google', value: 40 }]} />
   */
  import { safeColor } from '../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import Progress from '../components/Progress/Progress.svelte';
  import { useLocale } from '../i18n/state.svelte.js';
  import { chartColors } from './chart-colors.svelte.js';
  import { numberWriter } from '../utils/format.js';

  /** Other attributes go to the `<ol>`. */
  interface Props extends Omit<HTMLAttributes<HTMLOListElement>, 'class' | 'children'> {
    items: RankedBarItem[];
    /** Smallest value the full bar stands for. Four rows of `1` with `floor={5}` are 20% wide, not 100%. Default 0. */
    floor?: number;
    /** How a value is written. Default: the locale's number format. */
    format?: (value: number) => string;
    /** `'brand'` (default): every bar in the brand colour. `'series'`: one palette colour per label, as in the charts. */
    colors?: 'brand' | 'series';
    /** Bar thickness, as `Progress`. Default `'md'`. */
    size?: 'sm' | 'md' | 'lg';
    /** Accessible name of the list. */
    label?: string;
    class?: string;
  }

  let { items, floor = 0, format, colors = 'brand', size = 'md', label, class: className = '', ...rest }: Props = $props();

  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));
  const scale = $derived(items.reduce((n, i) => Math.max(n, i.value), Math.max(floor, 0)) || 1);
  const palette = chartColors(() => items.map((i) => i.label), () => colors === 'series');
  const paint = (item: RankedBarItem) => safeColor(item.color, 'RankedBar') ?? (colors === 'series' ? palette.of(item.label) : palette.brand);
</script>

<ol {...rest} class="ca-ranked-bar {className}" aria-label={label} role="list">
  {#each items as item}
    {@const value = Math.max(0, item.value)}
    {@const color = paint(item)}
    <li class="ca-ranked-bar__row" data-empty={value === 0 ? '' : undefined} style={color ? `--ca-progress-bar:${color}` : undefined}>
      <span class="ca-ranked-bar__label">{item.label}</span>
      <Progress class="ca-ranked-bar__bar" {size} {value} max={scale} aria-hidden="true" />
      <span class="ca-ranked-bar__value">{write(item.value)}</span>
    </li>
  {/each}
</ol>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* One grid for the list, a subgrid per row: every bar starts and ends at the same x. The label column is as
       wide as the longest label up to 40% and wraps beyond that (the row grows), so a long name neither pushes the
       number off nor is cut under a larger text size or the spacing of WCAG 1.4.12 (#1657). */
    .ca-ranked-bar {
      display: grid;
      grid-template-columns: fit-content(40%) minmax(0, 1fr) auto;
      column-gap: var(--ca-space-3);
      row-gap: var(--ca-space-2);
      align-items: center;
      margin: 0;
      padding: 0;
      list-style: none;
      min-width: 0;
    }
    .ca-ranked-bar__row {
      display: grid;
      grid-template-columns: subgrid;
      grid-column: 1 / -1;
      align-items: center;
      min-width: 0;
      --ca-progress-bar: var(--ca-brand-text);
    }
    .ca-ranked-bar__label {
      min-width: 0;
      overflow-wrap: anywhere;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
    }
    .ca-ranked-bar__value {
      white-space: nowrap;
      text-align: end;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
      font-variant-numeric: tabular-nums;
      color: var(--ca-text-primary);
    }
    /* A value above zero is always visible: the bar is never thinner than 3% of the track. */
    .ca-ranked-bar__row:not([data-empty]) :global(.ca-progress__indicator) { --ca-x-progress-min: 3%; }
}
</style>
