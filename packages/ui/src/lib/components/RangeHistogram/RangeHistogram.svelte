<script lang="ts">
  /**
   * RangeHistogram: a histogram with a two-handle range over it, to pick a stretch of bars (a time window
   * of an audio recording, a price band). The handles are a `Slider` in range mode that stops one at the
   * other, so `start <= end` always; keys (arrows, PageUp/Down, Home, End), a mouse or a finger on the strip
   * moves the nearest one, and `aria-valuenow` is the bar's index. `playhead` marks the bar being played, and
   * with `playing` the bars up to it take the played colour.
   *
   *   <RangeHistogram values={levels} bind:start bind:end label="Clip" />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { rangeHistogram } from '../../i18n/groups/rangeHistogram.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import Slider from '../Slider/Slider.svelte';
  import { numberWriter } from '../../utils/format.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onchange'> {
    /** One value per bar, 0 or more. */
    values: number[];
    /** Index of the first selected bar. Default 0. */
    start?: number;
    /** Index of the last selected bar. Default: the last bar. */
    end?: number;
    /** Index of the bar being played: a marker, and the played state on the bars up to it while `playing`. */
    playhead?: number;
    /** The playhead is moving: bars up to it take the played colour. */
    playing?: boolean;
    /** Accessible name of the range; the handles add "minimum" and "maximum". Default: "Range". */
    label?: string;
    /** How a total is written in the summary. Default: the locale's number format. */
    format?: (value: number) => string;
    /** What a handle says for bar `index` (a date and its count), in place of the number. */
    valueText?: (index: number) => string;
    /** Height of the bars. Default `var(--ca-space-16)`. */
    height?: string;
    disabled?: boolean;
    /** Called when the selection changes (by key or by pointer). */
    onchange?: (range: { start: number; end: number }) => void;
    class?: string;
  }

  let {
    values,
    start = $bindable<number | undefined>(undefined),
    end = $bindable<number | undefined>(undefined),
    playhead,
    playing = false,
    label,
    format,
    height,
    valueText,
    disabled = false,
    onchange,
    class: className = '',
    style: extra,
    ...rest
  }: Props = $props();

  const msg = useMessages(rangeHistogram);
  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));

  const n = $derived(values.length);
  const last = $derived(Math.max(0, n - 1));
  const peak = $derived(values.reduce((n, v) => Math.max(n, v), 0) || 1);
  // The selection as the handles see it: whole bars inside the histogram, start never past end.
  const to = $derived(Math.min(last, Math.max(0, Math.round(end ?? last))));
  const from = $derived(Math.min(to, Math.max(0, Math.round(start ?? 0))));
  const total = $derived(values.slice(from, to + 1).reduce((t, v) => t + Math.max(0, v), 0));

  function change([a, b]: number[]) {
    start = a;
    end = b;
    onchange?.({ start: a, end: b });
  }
</script>

<div
  {...rest}
  class="ca-range-histogram {className}"
  style="--ca-rh-count:{n};{height ? `--ca-rh-height:${height};` : ''}{extra ?? ''}"
>
  <div class="ca-range-histogram__bars" aria-hidden="true">
    {#each values as v, i (i)}
      <span
        class={['ca-range-histogram__bar', {
          'ca-range-histogram__bar--played': playing && playhead !== undefined && i <= playhead,
        }]}
        data-selected={i >= from && i <= to ? '' : undefined}
        style="--ca-rh-h:{(Math.max(0, v) / peak) * 100}"
      ></span>
    {/each}
    {#if playhead !== undefined && playhead >= 0 && playhead < n}
      <span class="ca-range-histogram__playhead" style="--ca-rh-at:{playhead}"></span>
    {/if}
  </div>
  <Slider
    class="ca-range-histogram__slider"
    values={[from, to]}
    min={0}
    max={last}
    step={1}
    crossing="stop"
    {disabled}
    label={label ?? msg().rangeHistogram.name}
    hideLabel
    format={valueText}
    onchange={change}
  />
  <p class="ca-sr-only">{msg().rangeHistogram.summary(from + 1, to + 1, n, write(total))}</p>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-range-histogram {
      /* The handle is as big as the Slider's, and the bars are laid out so handle i is centred on bar i. */
      --ca-rh-thumb: var(--ca-slider-thumb-size, var(--ca-space-5));
      --ca-rh-slot: calc((100% - var(--ca-rh-thumb)) / max(1, var(--ca-rh-count) - 1));
      position: relative;
      height: calc(var(--ca-rh-height, var(--ca-space-16)) + var(--ca-rh-thumb));
      min-width: 0;
    }
    .ca-range-histogram__bars {
      position: absolute;
      inset-block: 0 var(--ca-rh-thumb);
      inset-inline-start: calc(var(--ca-rh-thumb) / 2 - var(--ca-rh-slot) / 2);
      width: calc(var(--ca-rh-slot) * var(--ca-rh-count));
      display: grid;
      grid-template-columns: repeat(var(--ca-rh-count), minmax(0, 1fr));
      pointer-events: none;
    }
    /* One row exactly as tall as the bars, so a bar's percentage height is a share of it. */
    .ca-range-histogram__bars { grid-template-rows: minmax(0, 1fr); }
    .ca-range-histogram__bar {
      align-self: end;
      height: calc(var(--ca-rh-h) * 1%);
      min-height: var(--ca-space-0-5);
      margin-inline: 12.5%;
      border-radius: var(--ca-radius-xs) var(--ca-radius-xs) 0 0;
      background: var(--ca-text-secondary);
      opacity: var(--ca-range-histogram-bar-opacity, 0.35);
      transition: background-color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-range-histogram__bar[data-selected] {
      background: var(--ca-brand-text);
      opacity: 1;
    }
    .ca-range-histogram__bar--played[data-selected] {
      background: var(--ca-semantic-success);
    }
    .ca-range-histogram__playhead {
      position: absolute;
      inset-block: 0;
      inset-inline-start: calc((var(--ca-rh-at) + 0.5) / var(--ca-rh-count) * 100%);
      width: var(--ca-border-width-strong);
      translate: -50% 0;
      background: var(--ca-text-primary);
    }
    /* The Slider covers the whole box so a touch anywhere on the bars picks the nearest handle; its track and
       handles sit on the bottom line, under the bars. */
    .ca-range-histogram :global(.ca-range-histogram__slider) {
      position: absolute;
      inset: 0;
      width: auto;
      height: auto;
      align-items: flex-end;
    }
    .ca-range-histogram :global(.ca-slider__track) {
      margin-block-end: calc((var(--ca-rh-thumb) - var(--ca-slider-track-height, var(--ca-space-1))) / 2);
    }
}
</style>
