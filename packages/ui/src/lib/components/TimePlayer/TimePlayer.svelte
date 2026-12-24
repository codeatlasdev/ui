<script lang="ts">
  /**
   * TimePlayer: plays a selection of days through a date range, over a histogram of the volume per day that is also
   * the scrubber (a `RangeHistogram`). Drag a handle to select one day or a window; play slides it day by day and
   * stops at the end. Space plays and pauses, Left and Right step the whole window. It never starts by itself.
   *
   *   <TimePlayer {days} values={volume} bind:range label="Orders by day" />
   */
  import { ChevronLeft, ChevronRight, Pause, Play } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { timePlayer } from '../../i18n/groups/timePlayer.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { numberWriter } from '../../utils/format.js';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import RangeHistogram from '../RangeHistogram/RangeHistogram.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** The days, oldest first. */
    days: readonly Date[];
    /** Volume of each day, same length as `days`. */
    values: number[];
    /** Bindable: the selected days. Default: all of them. Pressing play from there starts at the first day. */
    range?: { start: Date; end: Date };
    /** Playback speeds in days per second; the button cycles them. */
    speeds?: number[];
    /** Accessible name, and the title over the chart. */
    label: string;
    /** How a count is written ("12 orders"). Default: the locale's number. */
    format?: (value: number) => string;
    class?: string;
  }

  let { days, values, range = $bindable(), speeds = [1, 2, 4], label, format, class: className = '', ...rest }: Props = $props();

  const t = useMessages(timePlayer);
  const locale = useLocale();
  const write = $derived(format ?? numberWriter(locale));
  const date = $derived(new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }));

  const last = $derived(Math.max(0, days.length - 1));
  const indexOf = (d: Date | undefined, fallback: number) => {
    if (!d) return fallback;
    const at = days.findIndex((day) => day.getTime() >= d.getTime());
    return at < 0 ? last : at;
  };
  const from = $derived(indexOf(range?.start, 0));
  const to = $derived(Math.max(from, indexOf(range?.end, last)));
  const total = (a: number, b: number) => values.slice(a, b + 1).reduce((sum, v) => sum + v, 0);
  const summary = $derived(
    !days.length ? t().timePlayer.empty
    : from === to ? t().timePlayer.day(date.format(days[from]), write(values[from] ?? 0))
    : t().timePlayer.window(date.format(days[from]!), date.format(days[to]!), write(total(from, to)))
  );

  let playing = $state(false);
  let speed = $state(untrack(() => speeds[0] ?? 1));

  function select(a: number, b: number) {
    if (days.length) range = { start: days[a]!, end: days[b]! };
  }
  /** The window moves whole; `false` when it is already against that end. */
  function step(by: number): boolean {
    const width = to - from;
    const next = Math.min(last - width, Math.max(0, from + by));
    if (next === from) return false;
    select(next, next + width);
    return true;
  }
  function toggle() {
    if (playing) return (playing = false);
    // A window that covers everything has nowhere to go: play the days one by one. At the end: from the start.
    if (from === 0 && to === last) select(0, 0);
    else if (to === last) select(0, to - from);
    playing = true;
  }

  $effect(() => {
    if (!playing) return;
    const timer = setInterval(() => untrack(() => {
      if (!step(1) || to === last) playing = false;
    }), 1000 / speed);
    return () => clearInterval(timer);
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement;
    // The handles keep their arrows and a button its Space.
    if (e.key === ' ' && !el.closest('button')) toggle();
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !el.closest('[role="slider"]')) {
      playing = false;
      step(e.key === 'ArrowRight' ? 1 : -1);
    } else return;
    e.preventDefault();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div {...rest} class="ca-time-player {className}" role="group" aria-label={label} {onkeydown}>
  <div class="ca-time-player__head">
    <span class="ca-time-player__label">{label}</span>
    <output class="ca-time-player__now" aria-live={playing ? 'off' : 'polite'}>{summary}</output>
  </div>
  {#if days.length}
    <RangeHistogram
      {values}
      {label}
      start={from}
      end={to}
      playhead={playing ? to : undefined}
      valueText={(i) => t().timePlayer.day(date.format(days[i]!), write(values[i] ?? 0))}
      onchange={(r) => ((playing = false), select(r.start, r.end))}
    />
    <div class="ca-time-player__controls">
      <IconButton variant="ghost" aria-label={t().timePlayer.previous} disabled={from === 0} onclick={() => ((playing = false), step(-1))}><ChevronLeft size={20} aria-hidden="true" /></IconButton>
      <IconButton variant="filled" aria-label={playing ? t().timePlayer.pause : t().timePlayer.play} onclick={toggle}>
        {#if playing}<Pause size={20} aria-hidden="true" />{:else}<Play size={20} aria-hidden="true" />{/if}
      </IconButton>
      <IconButton variant="ghost" aria-label={t().timePlayer.next} disabled={to === last} onclick={() => ((playing = false), step(1))}><ChevronRight size={20} aria-hidden="true" /></IconButton>
      {#if speeds.length > 1}
        <Button variant="ghost" size="sm" class="ca-time-player__speed" aria-label="{speed}× · {t().timePlayer.speed(speed)}" onclick={() => (speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length]!)}>{speed}×</Button>
      {/if}
    </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-time-player { display: flex; flex-direction: column; gap: var(--ca-space-3); min-width: 0; }
    .ca-time-player__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--ca-space-1) var(--ca-space-3); }
    .ca-time-player__label { font-weight: var(--ca-font-weight-semibold); font-size: var(--ca-font-size-body2); color: var(--ca-text-primary); }
    .ca-time-player__now { font-size: var(--ca-font-size-body2); font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }
    .ca-time-player__controls { display: flex; align-items: center; justify-content: center; gap: var(--ca-space-2); }
}
</style>
