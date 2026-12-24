<script lang="ts">
  /**
   * TrendLine: a sparkline as one inline SVG, for a KPI's trend (#1889). No chart library: `KpiCard` with a
   * TrendLine ships no ECharts. The same series rules as the charts `Sparkline` (a `null` is a gap, a lone value a
   * dot, zeros a flat line, fewer than `minPoints` values "no data yet"), and the colours of its `trend`. Use the
   * charts `Sparkline` for a tooltip on hover.
   *
   *   <KpiCard title="Revenue" value={112000} trend={18.4}>{#snippet chart()}<TrendLine data={days} trend="up" label="Revenue, 30 days" />{/snippet}</KpiCard>
   */
  import { safeColor } from '../../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { charts } from '../../i18n/groups/charts.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { numberWriter } from '../../utils/format.js';
  import { sparkGaps, sparkStatus, trendShape } from '../../utils/spark.js';
  import Skeleton from '../Skeleton/Skeleton.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** The values, left to right. A `null` (or `NaN`) is a gap: the line breaks there. */
    data: (number | null)[];
    /** `line` (default, with a soft fill under it) or `bar`. */
    variant?: 'line' | 'bar';
    /** Colour by direction: `up` success, `down` error, otherwise the secondary text colour. */
    trend?: 'up' | 'down' | 'neutral';
    /** Any CSS colour; wins over `trend`. */
    color?: string;
    /** The ends of the scale. Default: the data's range, including 0. */
    min?: number;
    max?: number;
    /** Accessible name, followed by the range and the last value. Default: "Trend". */
    label?: string;
    /** How a value is written in the accessible name. Default: the locale's number format. */
    format?: (value: number) => string;
    /** Fewer values than this is "no data yet": a dashed placeholder in the same box. Zeros count. @default 4 */
    minPoints?: number;
    /** Caption of the placeholder, also its accessible name. */
    emptyLabel?: string;
    /** Data is on its way: a skeleton in the same box. */
    loading?: boolean;
    /** Any CSS length. @default "48px" */
    height?: string;
    class?: string;
  }

  let {
    data,
    variant = 'line',
    trend,
    color,
    min,
    max,
    label,
    format,
    minPoints = 4,
    emptyLabel,
    loading = false,
    height = '48px',
    class: className = '',
    style: extra,
    ...rest
  }: Props = $props();

  // The charts group: "no data yet" and "loading" read the same as the charts Sparkline's.
  const t = useMessages(charts);
  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));
  const gaps = $derived(sparkGaps(data));
  const status = $derived(sparkStatus(gaps, minPoints, loading));
  const shape = $derived(trendShape(data, variant, { min, max }));
  const tone = $derived(
    safeColor(color, 'TrendLine') ?? (trend === 'up' ? 'var(--ca-semantic-success)' : trend === 'down' ? 'var(--ca-semantic-error)' : undefined)
  );
  const name = $derived.by(() => {
    const present = gaps.values.filter((v): v is number => v !== null);
    if (!present.length) return label ?? t().charts.trend;
    const [low, high] = [Math.min, Math.max].map((pick) => write(present.reduce((a, b) => pick(a, b))));
    return t().charts.trendSummary(label ?? t().charts.trend, low, high, write(present[present.length - 1]));
  });
</script>

<div
  {...rest}
  class="ca-trend-line {className}"
  style="--ca-trend-line-h:{height};{tone ? `--ca-trend-line-color:${tone};` : ''}{extra ?? ''}"
  aria-busy={loading || undefined}
>
  {#if status === 'loading'}
    <div class="ca-trend-line__state" role="img" aria-label={t().charts.loading}><Skeleton variant="rounded" height="100%" /></div>
  {:else if status === 'empty'}
    <div class="ca-trend-line__state" role="img" aria-label={emptyLabel ?? t().charts.empty}>
      <span class="ca-trend-line__ghost" aria-hidden="true"></span>
      {#if emptyLabel}<span class="ca-trend-line__empty-label" aria-hidden="true">{emptyLabel}</span>{/if}
    </div>
  {:else}
    <svg class="ca-trend-line__svg" viewBox="0 0 {shape.width} 100" preserveAspectRatio="none" role="img" aria-label={name}>
      {#if variant === 'bar'}
        {#each shape.bars as b (b.x)}<rect class="ca-trend-line__bar" x={b.x} y={b.y} width="0.6" height={b.height} />{/each}
      {:else}
        {#if shape.area}<path class="ca-trend-line__area" d={shape.area} />{/if}
        {#if shape.line}<path class="ca-trend-line__line" d={shape.line} />{/if}
      {/if}
    </svg>
    <!-- A lone value as a dot over the SVG: a circle in the stretched viewBox would be an ellipse. -->
    {#each shape.dots as d (d.x)}
      <span class="ca-trend-line__dot" style="--ca-trend-x:{d.x / shape.width};--ca-trend-y:{d.y / 100}" aria-hidden="true"></span>
    {/each}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-trend-line {
    --_color: var(--ca-trend-line-color, var(--ca-text-secondary));
    position: relative;
    height: var(--ca-trend-line-h);
    min-width: 0;
  }
  .ca-trend-line__dot {
    position: absolute;
    /* Physical: the SVG's x axis does not flip in a right-to-left page, and the dot must sit on its value. */
    left: calc(var(--ca-trend-x) * 100%);
    top: calc(var(--ca-trend-y) * 100%);
    width: var(--ca-space-1-5);
    aspect-ratio: 1;
    translate: -50% -50%;
    border-radius: 50%;
    background: var(--_color);
  }
  .ca-trend-line__svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .ca-trend-line__line {
    fill: none;
    stroke: var(--_color);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    /* The plot is stretched to the box; the stroke keeps 2 CSS px, and a lone value's round cap stays a dot. */
    vector-effect: non-scaling-stroke;
  }
  .ca-trend-line__area { fill: var(--_color); opacity: var(--ca-trend-line-area-opacity, 0.12); }
  .ca-trend-line__bar { fill: var(--_color); }
  .ca-trend-line__state {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--ca-space-1);
  }
  /* Outline only, dashed: it cannot pass for a series of zeros. */
  .ca-trend-line__ghost {
    width: 100%;
    border-block-start: var(--ca-border-width-strong) dashed var(--ca-text-secondary);
  }
  .ca-trend-line__empty-label {
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
    text-align: center;
  }
  @media (forced-colors: active) {
    .ca-trend-line__line { stroke: CanvasText; }
    .ca-trend-line__area, .ca-trend-line__bar { fill: CanvasText; }
  }
}
</style>
