<script lang="ts" module>
  export interface ActivityStripItem {
    /** Names the column: "14h", "Mon". Spoken, shown in the caption and under a tick. */
    label: string;
    /** The value above the axis. */
    a: number;
    /** The value below the axis. Omit for a strip that only goes up. */
    b?: number;
  }

  /** An instant on the strip (the session dropped, "now"): a line on column `at`, spoken with that column. */
  export interface ActivityStripMark {
    at: number;
    label: string;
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
  import './activity-strip.css';
  import { type StripAxis, type StripScale, stripGeometry } from './strip-scale.js';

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
    /** `side` scales each side to its own peak: a quiet side (sent, against received) still uses its height. @default 'shared' */
    scale?: StripScale;
    /** `proportional` gives each side the share of its peak (20% to 80%) instead of half. @default 'center' */
    axis?: StripAxis;
    /** Instants on the strip: a line on a column, its label shown there and spoken with the column. */
    marks?: ActivityStripMark[];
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
    scale = 'shared',
    axis = 'center',
    marks = [],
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
  const geo = $derived(stripGeometry(data, { scale, axis }));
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
    const here = marks.filter((m) => m.at === i).map((m) => m.label);
    return `${d.label}: ${parts.join(', ')}${here.length ? ` (${here.join(', ')})` : ''}`;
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
      style="--ca-strip-axis:{geo.axis}"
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
          {#if d.a > 0}<span class="ca-activity-strip__bar ca-activity-strip__bar--a" style="--ca-strip-h:{geo.a(d.a)}"></span>{/if}
          {#if d.b && d.b > 0}<span class="ca-activity-strip__bar ca-activity-strip__bar--b" style="--ca-strip-h:{geo.b(d.b)}"></span>{/if}
        </div>
      {/each}
      {#each marks as m (m.at)}
        {#if data[m.at]}<span class="ca-activity-strip__mark" style="--ca-strip-at:{m.at}" aria-hidden="true">{m.label}</span>{/if}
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
