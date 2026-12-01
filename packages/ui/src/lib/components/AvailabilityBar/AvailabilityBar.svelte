<script lang="ts">
  /**
   * AvailabilityBar: one bar for a stretch of time, cut by interval into available, degraded and
   * unavailable, with the hours nobody measured drawn as "no data" and never as available. It is a
   * single named image: the name carries the share of each status, so the colour is never the only signal.
   * Plain HTML and CSS, no chart library; it fills the width of its parent.
   *
   *   <AvailabilityBar label="API, last 24 hours" from={start} to={end} intervals={[{ from, to, status: "down" }]} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { availabilityBar } from '../../i18n/groups/availabilityBar.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { type AvailabilityInterval, availabilitySegments } from './segments.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
    /** Who was available when. Any order; where two overlap the later one wins; what no interval covers is "no data". */
    intervals: AvailabilityInterval[];
    /** Start of the stretch shown (`Date`, timestamp or ISO string). Default: the first interval's start. */
    from?: Date | number | string;
    /** End of the stretch shown. Default: the last interval's end. */
    to?: Date | number | string;
    /** Accessible name. Default: "Availability". */
    label?: string;
    /** A fixed CSS height. Default: 0.75rem. */
    height?: string;
    class?: string;
  }

  let { intervals, from, to, label, height, class: className = '', style: extra, ...rest }: Props = $props();

  const msg = useMessages(availabilityBar);
  const locale = useLocale();
  const segments = $derived(availabilitySegments(intervals, { from, to }));

  const summary = $derived.by(() => {
    const m = msg().availabilityBar;
    if (!segments.length) return `${label ?? m.name}: ${m.empty}`;
    const pct = new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: 1 });
    const total = (status: string) => segments.reduce((t, s) => (s.status === status ? t + s.share : t), 0);
    const parts = (['up', 'degraded', 'down', 'gap'] as const)
      .filter((s) => total(s) > 0)
      .map((s) => m.part(m.status[s], pct.format(total(s) / 100)));
    return m.summary(label ?? m.name, parts.join(', '));
  });
</script>

<div
  {...rest}
  class="ca-availability {className}"
  role="img"
  aria-label={summary}
  style="{height ? `--ca-availability-height:${height};` : ''}{extra ?? ''}"
>
  {#each segments as s (s.from)}
    <span class="ca-availability__seg" data-status={s.status} style="--ca-availability-share:{s.share}"></span>
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-availability {
      display: flex;
      inline-size: 100%;
      block-size: var(--ca-availability-height, var(--ca-space-3));
      min-inline-size: 0;
      border-radius: var(--ca-radius-xs);
      overflow: hidden;
      background: var(--ca-action-hover);
    }
    .ca-availability__seg {
      flex: 0 0 calc(var(--ca-availability-share) * 1%);
      min-inline-size: 0;
    }
    .ca-availability__seg[data-status="up"] { background: var(--ca-semantic-success); }
    .ca-availability__seg[data-status="degraded"] { background: var(--ca-semantic-warning); }
    /* Down is striped as well as red, and no data is dashed and empty: neither reads by colour alone. */
    .ca-availability__seg[data-status="down"] {
      background: repeating-linear-gradient(
        135deg,
        var(--ca-semantic-error) 0 var(--ca-space-1),
        color-mix(in oklab, var(--ca-semantic-error) 55%, var(--ca-surface-base)) var(--ca-space-1) var(--ca-space-2)
      );
    }
    .ca-availability__seg[data-status="gap"] {
      background: transparent;
      box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-control);
    }
    @media (forced-colors: active) {
      .ca-availability { forced-color-adjust: none; outline: 1px solid CanvasText; }
      .ca-availability__seg[data-status="up"] { background: Highlight; }
      .ca-availability__seg[data-status="degraded"] { background: GrayText; }
      .ca-availability__seg[data-status="down"] { background: CanvasText; }
      .ca-availability__seg[data-status="gap"] { background: Canvas; }
    }
}
</style>
