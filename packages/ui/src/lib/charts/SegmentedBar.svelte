<script lang="ts" module>
  export interface SegmentedBarItem {
    label: string;
    value: number;
    /** A CSS colour for this segment. Wins over the palette. */
    color?: string;
  }
</script>

<script lang="ts">
  /**
   * SegmentedBar: one bar split into parts of a whole (payment methods, status mix), with a list under it
   * that names every part, its value and its share. The shares are whole numbers that add up to exactly 100.
   * The bar is decorative: the list is what assistive technology reads (`legend={false}` drops the list, and
   * the bar is then an image named with every part). Colours come from the chart palette.
   *
   *   <SegmentedBar label="Revenue by channel" items={[{ label: 'Pix', value: 50 }, { label: 'Card', value: 30 }]} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { useLocale } from '../i18n/state.svelte.js';
  import { chartColors } from './chart-colors.svelte.js';
  import { numberWriter } from '../utils/format.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    items: SegmentedBarItem[];
    /** How a value is written in the list. Default: the locale's number format. */
    format?: (value: number) => string;
    /** Show each part's share of the whole after its value. Default true. */
    percent?: boolean;
    /** Accessible name of the list, and the start of the bar's name without it. */
    label?: string;
    /** Show the list under the bar. Without it the bar's name says each part, value and share. Default true. */
    legend?: boolean;
    /** A part was picked. The list rows become buttons (the keyboard path) and the segments take the pointer. */
    onselect?: (item: SegmentedBarItem) => void;
    /** Writes each share inside its segment, where it fits; a segment too narrow shows none. */
    showValue?: boolean;
    class?: string;
  }

  let { items, format, percent = true, label, legend = true, onselect, showValue = false, class: className = '', ...rest }: Props = $props();

  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));
  const palette = chartColors(() => items.map((i) => i.label), () => true);
  const paint = (item: SegmentedBarItem) => item.color ?? palette.of(item.label);

  const values = $derived(items.map((i) => Math.max(0, i.value)));
  const total = $derived(values.reduce((a, b) => a + b, 0));
  // Largest remainder: floor every share, then hand the missing points to the biggest fractions, so the
  // rounded shares add up to 100 instead of 99 or 101.
  const shares = $derived.by(() => {
    if (total === 0) return values.map(() => 0);
    const exact = values.map((v) => (v / total) * 100);
    const out = exact.map(Math.floor);
    const order = exact.map((e, i) => [e - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const missing = 100 - out.reduce((a, b) => a + b, 0);
    for (let k = 0; k < missing; k++) out[order[k][1]]++;
    return out;
  });
  const parts = $derived(items.map((item, i) => `${item.label} ${write(item.value)} (${shares[i]}%)`).join(', '));
  const name = $derived(label ? `${label}: ${parts}` : parts);
</script>

<div {...rest} class="ca-segmented-bar {className}">
  <div
    class="ca-segmented-bar__bar"
    data-values={showValue ? '' : undefined}
    role={legend || onselect ? undefined : 'img'}
    aria-label={legend || onselect ? undefined : name}
    aria-hidden={legend ? 'true' : undefined}
  >
    {#each items as item, i}
      {#if values[i] > 0}
        <!-- With the list, a segment is a second target for the pointer: not focusable, not announced. -->
        <svelte:element
          this={onselect ? 'button' : 'span'}
          type={onselect ? 'button' : undefined}
          tabindex={onselect && legend ? -1 : undefined}
          aria-label={onselect && !legend ? `${item.label} ${write(item.value)} (${shares[i]}%)` : undefined}
          role={onselect ? 'button' : undefined}
          class="ca-segmented-bar__seg"
          style="--ca-seg-grow:{values[i]};{paint(item) ? `--ca-seg-color:${paint(item)}` : ''}"
          onclick={onselect && (() => onselect(item))}
        >{#if showValue}<span class="ca-x-seg-value" aria-hidden="true">{shares[i]}%</span>{/if}</svelte:element>
      {/if}
    {/each}
  </div>
  {#if legend}
  <ul class="ca-segmented-bar__list" role="list" aria-label={label}>
    {#each items as item, i}
      <li class="ca-segmented-bar__item">
        <svelte:element this={onselect ? 'button' : 'span'} type={onselect ? 'button' : undefined} role={onselect ? 'button' : undefined} class="ca-x-seg-row" onclick={onselect && (() => onselect(item))}>
        <span class="ca-segmented-bar__swatch" style={paint(item) ? `--ca-seg-color:${paint(item)}` : undefined} aria-hidden="true"></span>
        <span class="ca-segmented-bar__name">{item.label}</span>
        <span class="ca-segmented-bar__value">{write(item.value)}</span>
        {#if percent}<span class="ca-segmented-bar__pct">{shares[i]}%</span>{/if}
        </svelte:element>
      </li>
    {/each}
  </ul>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-segmented-bar {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-3);
      min-width: 0;
    }
    .ca-segmented-bar__bar {
      display: flex;
      gap: var(--ca-space-0-5);
      height: var(--ca-space-3);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-outline-default);
      overflow: hidden;
    }
    .ca-segmented-bar__seg {
      flex: var(--ca-seg-grow) 1 0;
      min-width: var(--ca-space-0-5);
      background: var(--ca-seg-color, var(--ca-brand-main));
    }
    .ca-segmented-bar__list {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto auto;
      column-gap: var(--ca-space-2);
      row-gap: var(--ca-space-1-5);
      align-items: center;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ca-segmented-bar__item {
      display: grid;
      grid-template-columns: subgrid;
      grid-column: 1 / -1;
      align-items: center;
    }
    .ca-x-seg-row {
      display: grid;
      grid-template-columns: subgrid;
      grid-column: 1 / -1;
      align-items: center;
      padding: 0;
      border: 0;
      background: none;
      font-family: inherit;
      text-align: start;
      border-radius: var(--ca-radius-xs);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
    }
    button.ca-x-seg-row:hover { background: var(--ca-action-hover); }
    button.ca-segmented-bar__seg { padding: 0; border: 0; }
    button.ca-segmented-bar__seg:hover { filter: brightness(1.12); }
    button.ca-segmented-bar__seg:focus-visible { outline: var(--ca-border-width-strong) solid var(--ca-text-primary); outline-offset: calc(-2 * var(--ca-border-width-strong)); }
    /* The share sits on its own chip, so it reads on any segment colour; a segment under 3rem shows none. */
    .ca-segmented-bar__bar[data-values] { height: var(--ca-space-6); }
    .ca-segmented-bar__bar[data-values] .ca-segmented-bar__seg { container-type: inline-size; display: grid; place-items: center; }
    .ca-x-seg-value { display: none; padding: 0 var(--ca-space-1); border-radius: var(--ca-radius-xs); background: var(--ca-surface-overlay); color: var(--ca-text-primary); font-size: var(--ca-font-size-micro); font-variant-numeric: tabular-nums; line-height: var(--ca-line-height-snug); }
    @container (min-width: 3rem) { .ca-x-seg-value { display: block; } }
    @media (forced-colors: active) {
      .ca-segmented-bar__seg { forced-color-adjust: none; outline: var(--ca-border-width) solid CanvasText; }
      .ca-segmented-bar__swatch { forced-color-adjust: none; }
    }
    .ca-segmented-bar__swatch {
      width: var(--ca-space-2-5);
      height: var(--ca-space-2-5);
      border-radius: var(--ca-radius-xs);
      background: var(--ca-seg-color, var(--ca-brand-main));
    }
    .ca-segmented-bar__name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-segmented-bar__value,
    .ca-segmented-bar__pct {
      white-space: nowrap;
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
    .ca-segmented-bar__value { font-weight: var(--ca-font-weight-semibold); }
    .ca-segmented-bar__pct { color: var(--ca-text-secondary); min-width: 4ch; }
}
</style>
