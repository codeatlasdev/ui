<script lang="ts" module>
  export interface ActivityStripItem {
    /** Names the column: "14h", "Mon". Spoken, shown in the caption and under a tick. */
    label: string;
    /** The value above the axis. */
    a: number;
    /** The value below the axis, on the same scale. Omit for a strip that only goes up. */
    b?: number;
  }
</script>

<script lang="ts">
  /**
   * ActivityStrip: a row of columns mirrored on an axis (received above, sent below), on one shared scale.
   * Plain HTML and CSS, no chart library. It is one `slider`: arrow keys, Home and End walk the columns, a
   * pointer or a finger focuses the one under it, and the focused column's counts are written above the strip
   * and spoken as the slider's value text. A text summary (totals and peak) stands in for the picture.
   *
   *   <ActivityStrip label="Messages, last 24 hours" aLabel="Received" bLabel="Sent" ticks={[0, 6, 12, 18]} data={hours} />
   *
   * It fills the height of its parent (at least 5rem); `height` fixes it instead.
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { activityStrip } from '../../i18n/groups/activityStrip.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import Skeleton from '../Skeleton/Skeleton.svelte';
  import { numberWriter } from '../../utils/format.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    data: ActivityStripItem[];
    /** Accessible name of the strip. Default: "Activity". */
    label?: string;
    /** What the values above the axis are, in the value text and the summary. Default: "Above the axis". */
    aLabel?: string;
    /** What the values below the axis are. Default: "Below the axis". */
    bLabel?: string;
    /** Columns (by index) that get their label under the axis, e.g. `[0, 6, 12, 18]`. */
    ticks?: number[];
    /** How a value is written. Default: the locale's number format. */
    format?: (value: number) => string;
    /** A fixed CSS height. Default: the parent's height. */
    height?: string;
    /** Data is on its way: a skeleton in the same box. */
    loading?: boolean;
    /** No data yet: a dashed placeholder in the same box. A strip with no columns is empty without it. */
    empty?: boolean;
    /** Caption of the empty placeholder, also its accessible name. Default: "No activity yet". */
    emptyLabel?: string;
    class?: string;
  }

  let {
    data,
    label,
    aLabel,
    bLabel,
    ticks = [],
    format,
    height,
    loading = false,
    empty = false,
    emptyLabel,
    class: className = '',
    style: extra,
    ...rest
  }: Props = $props();

  const msg = useMessages(activityStrip);
  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));
  const status = $derived(loading ? 'loading' : empty || !data.length ? 'empty' : 'ready');
  const uid = $props.id();

  const n = $derived(data.length);
  const scale = $derived(Math.max(...data.map((d) => Math.max(d.a, d.b ?? 0)), 0) || 1);
  const pct = (v: number | undefined) => (v && v > 0 ? (Math.min(v, scale) / scale) * 100 : 0);
  const hasB = $derived(data.some((d) => d.b !== undefined));
  const nameA = $derived(aLabel ?? msg().activityStrip.above);
  const nameB = $derived(bLabel ?? msg().activityStrip.below);

  function textOf(i: number): string {
    const d = data[i];
    if (!d) return '';
    // A side with nothing on it is left out; a column with nothing at all still says so.
    const parts: string[] = [];
    if (d.a > 0) parts.push(`${nameA} ${write(d.a)}`);
    if (d.b && d.b > 0) parts.push(`${nameB} ${write(d.b)}`);
    if (!parts.length) parts.push(`${nameA} ${write(0)}`);
    return `${d.label}: ${parts.join(', ')}`;
  }

  const summary = $derived.by(() => {
    const sum = (pick: (d: ActivityStripItem) => number) => data.reduce((t, d) => t + pick(d), 0);
    const m = msg().activityStrip;
    const lines = [m.total(nameA, write(sum((d) => d.a)))];
    if (hasB) lines.push(m.total(nameB, write(sum((d) => d.b ?? 0))));
    const top = data.reduce((best, d) => (d.a + (d.b ?? 0) > best.a + (best.b ?? 0) ? d : best), data[0]);
    if (top) lines.push(m.peak(top.label, write(top.a + (top.b ?? 0))));
    return lines.join('. ') + '.';
  });

  // The column in focus: under the pointer or finger, or reached by keys. null = none.
  let active = $state<number | null>(null);
  let plot = $state<HTMLElement>();

  function indexAt(clientX: number): number {
    const r = plot!.getBoundingClientRect();
    const ratio = r.width > 0 ? (clientX - r.left) / r.width : 0;
    const flipped = getComputedStyle(plot!).direction === 'rtl' ? 1 - ratio : ratio;
    return Math.min(n - 1, Math.max(0, Math.floor(flipped * n)));
  }
  const onpointermove = (e: PointerEvent) => (active = indexAt(e.clientX));
  const onpointerdown = (e: PointerEvent) => (active = indexAt(e.clientX));
  function onpointerleave() {
    if (plot && document.activeElement !== plot) active = null;
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const rtl = plot ? getComputedStyle(plot).direction === 'rtl' : false;
    const at = active ?? 0;
    let next: number;
    switch (e.key) {
      case 'ArrowRight': next = at + (rtl ? -1 : 1); break;
      case 'ArrowUp': next = at + 1; break;
      case 'ArrowLeft': next = at + (rtl ? 1 : -1); break;
      case 'ArrowDown': next = at - 1; break;
      case 'Home': next = 0; break;
      case 'End': next = n - 1; break;
      default: return;
    }
    e.preventDefault();
    active = Math.min(n - 1, Math.max(0, next));
  }
</script>

<div
  {...rest}
  class="ca-activity-strip {className}"
  style="{height ? `--_strip-height:${height};` : ''}--ca-strip-cols:{n};{extra ?? ''}"
  aria-busy={loading || undefined}
>
  {#if status === 'loading'}
    <div class="ca-activity-strip__loading" data-ca-chart-state="loading" role="img" aria-label={msg().activityStrip.loading}>
      <Skeleton variant="rounded" height="100%" />
    </div>
  {:else if status === 'empty'}
    <div class="ca-activity-strip__empty" data-ca-chart-state="empty" role="img" aria-label={emptyLabel ?? msg().activityStrip.empty}>
      <span class="ca-activity-strip__ghost" aria-hidden="true"></span>
      {#if emptyLabel}<span class="ca-activity-strip__empty-label" aria-hidden="true">{emptyLabel}</span>{/if}
    </div>
  {:else}
    <div class="ca-activity-strip__caption" aria-hidden="true">{active === null ? '' : textOf(active)}</div>
    <div
      bind:this={plot}
      class="ca-activity-strip__plot"
      role="slider"
      tabindex="0"
      aria-label={label ?? msg().activityStrip.name}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={n - 1}
      aria-valuenow={active ?? 0}
      aria-valuetext={textOf(active ?? 0)}
      aria-describedby="{uid}-summary"
      onfocus={() => (active ??= 0)}
      onblur={() => (active = null)}
      {onkeydown}
      {onpointermove}
      {onpointerdown}
      {onpointerleave}
    >
      {#each data as d, i (i)}
        <div class="ca-activity-strip__col" data-active={active === i ? '' : undefined}>
          {#if d.a > 0}<span class="ca-activity-strip__bar ca-activity-strip__bar--a" style="--ca-strip-h:{pct(d.a)}"></span>{/if}
          {#if d.b && d.b > 0}<span class="ca-activity-strip__bar ca-activity-strip__bar--b" style="--ca-strip-h:{pct(d.b)}"></span>{/if}
        </div>
      {/each}
    </div>
    {#if ticks.length}
      <div class="ca-activity-strip__ticks" aria-hidden="true">
        {#each ticks as at (at)}
          {#if data[at]}<span class="ca-activity-strip__tick" style="--ca-strip-at:{at}">{data[at].label}</span>{/if}
        {/each}
      </div>
    {/if}
    <p id="{uid}-summary" class="ca-sr-only">{summary}</p>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-activity-strip {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
      height: var(--_strip-height, 100%);
      min-height: var(--ca-space-20);
      min-width: 0;
    }
    .ca-activity-strip__caption {
      min-height: 1lh;
      font-size: var(--ca-font-size-caption);
      font-variant-numeric: tabular-nums;
      color: var(--ca-text-secondary);
    }
    .ca-activity-strip__plot {
      position: relative;
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: repeat(var(--ca-strip-cols), minmax(0, 1fr));
      gap: var(--ca-space-0-5);
      /* A finger scrubs across columns without scrolling the page sideways; it still scrolls up and down. */
      touch-action: pan-y;
      user-select: none;
      border-radius: var(--ca-radius-xs);
    }
    /* The axis the two sides mirror on. */
    .ca-activity-strip__plot::before {
      content: "";
      position: absolute;
      inset: 50% 0 auto;
      height: var(--ca-border-width);
      background: var(--ca-outline-default);
    }
    .ca-activity-strip__col {
      position: relative;
      min-width: 0;
      border-radius: var(--ca-radius-xs);
    }
    .ca-activity-strip__col[data-active] {
      background: var(--ca-action-hover);
    }
    .ca-activity-strip__bar {
      position: absolute;
      inset-inline: 0;
      /* Half the plot is one side, and a value above zero is never thinner than a hairline. */
      height: calc(var(--ca-strip-h) * 0.5%);
      min-height: var(--ca-space-0-5);
      animation: ca-strip-grow calc(400ms * var(--ca-motion-scale, 1)) var(--ca-ease-decelerate) both;
    }
    .ca-activity-strip__bar--a {
      bottom: 50%;
      background: var(--ca-strip-a, var(--ca-brand-text));
      border-radius: var(--ca-radius-xs) var(--ca-radius-xs) 0 0;
      transform-origin: bottom;
    }
    .ca-activity-strip__bar--b {
      top: 50%;
      background: var(--ca-strip-b, var(--ca-brand-text));
      opacity: var(--ca-strip-b-opacity, 0.5);
      border-radius: 0 0 var(--ca-radius-xs) var(--ca-radius-xs);
      transform-origin: top;
    }
    @keyframes ca-strip-grow {
      from { transform: scaleY(0); }
      to { transform: scaleY(1); }
    }
    .ca-activity-strip__ticks {
      position: relative;
      height: 1lh;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    /* A tick is centred under its column: columns are equal, so its middle is (index + 0.5) / count of the width. */
    .ca-activity-strip__tick {
      position: absolute;
      inset-inline-start: calc((var(--ca-strip-at) + 0.5) / var(--ca-strip-cols) * 100%);
      translate: -50% 0;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .ca-activity-strip__empty {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-1);
      min-height: 0;
    }
    /* Outline only, dashed: it cannot pass for a series of zeros. */
    .ca-activity-strip__ghost {
      width: 100%;
      border-block-start: var(--ca-border-width-strong) dashed var(--ca-text-secondary);
    }
    .ca-activity-strip__empty-label {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      text-align: center;
    }
    .ca-activity-strip__loading { flex: 1; min-height: 0; }
}
</style>
