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
  import { safeColor } from '../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useLocale } from '../i18n/state.svelte.js';
  import { chartColors } from './chart-colors.svelte.js';
  import { numberWriter } from '../utils/format.js';
  import './segmented-bar.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onselect'> {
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
    /** End of the scale (a budget, a capacity): the bar is filled only up to the parts. Default: their sum, or the highest mark. */
    max?: number;
    /** Targets on the same scale as the parts, drawn as ticks and listed under them. */
    marks?: { label: string; value: number }[];
    /** Index of the mark written above the bar. */
    labelAt?: number;
    class?: string;
  }

  let { items, format, percent = true, label, legend = true, onselect, showValue = false, max, marks = [], labelAt, class: className = '', ...rest }: Props = $props();

  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));
  const palette = chartColors(() => items.map((i) => i.label), () => true);
  const paint = (item: SegmentedBarItem) => safeColor(item.color, 'SegmentedBar') ?? palette.of(item.label);

  const values = $derived(items.map((i) => Math.max(0, i.value)));
  const total = $derived(values.reduce((a, b) => a + b, 0));
  const scale = $derived(marks.reduce((n, m) => Math.max(n, m.value), Math.max(max ?? 0, total)));
  const rest_ = $derived(Math.max(0, scale - total));
  const at = (v: number) => (scale > 0 ? Math.min(1, Math.max(0, v / scale)) : 0);
  const chosen = $derived(labelAt === undefined ? undefined : marks[labelAt]);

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
  const said = (item: SegmentedBarItem, i: number) => `${item.label} ${write(item.value)} (${shares[i]}%)`;
  const targets = $derived(marks.map((m) => `${m.label} ${write(m.value)}`));
  const parts = $derived([...items.map(said), ...targets].join(', '));
  const name = $derived(label ? `${label}: ${parts}` : parts);
  // Without the list the segment buttons name themselves: their group adds what they do not say.
  const group = $derived(!legend && onselect ? [label, ...targets].filter(Boolean).join(', ') : '');
</script>

<div {...rest} class="ca-segmented-bar {className}">
  <div class="ca-x-seg-scale">
  {#if chosen}
    <!-- Past the middle the label ends at the mark, before it starts there: half the width each way, so it never leaves. -->
    <span class="ca-x-seg-label" data-end={at(chosen.value) > 0.5 ? '' : undefined} style="--ca-x-at:{at(chosen.value)}" aria-hidden="true">{chosen.label} {write(chosen.value)}</span>
  {/if}
  <div
    class="ca-segmented-bar__bar"
    data-scaled={marks.length || rest_ ? '' : undefined}
    data-values={showValue ? '' : undefined}
    role={group ? 'group' : legend || onselect ? undefined : 'img'}
    aria-label={group || (legend || onselect ? undefined : name)}
    aria-hidden={legend ? 'true' : undefined}
  >
    {#each items as item, i}
      {#if values[i] > 0}
        <!-- With the list, a segment is a second target for the pointer: not focusable, not announced. -->
        <svelte:element
          this={onselect ? 'button' : 'span'}
          type={onselect ? 'button' : undefined}
          tabindex={onselect && legend ? -1 : undefined}
          aria-label={onselect && !legend ? said(item, i) : undefined}
          role={onselect ? 'button' : undefined}
          class="ca-segmented-bar__seg"
          style="--ca-seg-grow:{at(values[i]) * 100};{paint(item) ? `--ca-seg-color:${paint(item)}` : ''}"
          onclick={onselect && (() => onselect(item))}
        >{#if showValue}<span class="ca-x-seg-value" aria-hidden="true">{shares[i]}%</span>{/if}</svelte:element>
      {/if}
    {/each}
    {#if rest_ > 0 && total > 0}<span class="ca-x-seg-rest" style="--ca-seg-grow:{at(rest_) * 100}"></span>{/if}
  </div>
  {#each marks as mark, i}
    <span class="ca-x-seg-mark" data-chosen={i === labelAt ? '' : undefined} style="--ca-x-at:{at(mark.value)}" aria-hidden="true"></span>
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
    {#each marks as mark, i}
      <li class="ca-segmented-bar__item">
        <span class="ca-x-seg-row">
          <span class="ca-x-seg-tick" data-chosen={i === labelAt ? '' : undefined} aria-hidden="true"></span>
          <span class="ca-segmented-bar__name">{mark.label}</span>
          <span class="ca-segmented-bar__value">{write(mark.value)}</span>
        </span>
      </li>
    {/each}
  </ul>
  {/if}
</div>
