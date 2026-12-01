<script lang="ts">
  import { tick } from 'svelte';
  import EventButton from './EventButton.svelte';
  import { fmtDay, longDay } from './format.js';
  import { slotInstant } from './model.js';
  import type { EventCalendarState } from './state.svelte.js';
  import { dayZone, monthStep } from './zones.js';
  import type { CalendarDate } from '@internationalized/date';

  let { cal, helpId }: { cal: EventCalendarState; helpId: string } = $props();

  const weeks = $derived(Array.from({ length: cal.days.length / 7 }, (_, i) => cal.days.slice(i * 7, i * 7 + 7)));
  const heads = $derived(cal.days.slice(0, 7));
  // The one cell in the tab order: the last one focused, else the anchor day.
  let focused = $state<string>();
  const tabStop = $derived(
    focused && cal.days.some((d) => String(d) === focused) ? focused : String(cal.anchor.compare(cal.range.start) >= 0 && cal.anchor.compare(cal.range.end) <= 0 ? cal.anchor : cal.range.start)
  );
  let root: HTMLElement;

  async function focusDay(day: CalendarDate) {
    // A day outside the visible weeks moves the month first.
    if (day.compare(cal.range.start) < 0 || day.compare(cal.range.end) > 0) cal.o.setDate(day);
    focused = String(day);
    await tick();
    root.querySelector<HTMLElement>(`[data-day="${day}"]`)?.focus();
  }

  const STEP: Record<string, { days?: number; months?: number }> = {
    ArrowLeft: { days: -1 }, ArrowRight: { days: 1 }, ArrowUp: { days: -7 }, ArrowDown: { days: 7 },
    PageUp: { months: -1 }, PageDown: { months: 1 },
  };

  function onKey(e: KeyboardEvent, day: CalendarDate) {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const step = STEP[e.key];
    if (step) focusDay(day.add(step));
    else if (e.key === 'Home' || e.key === 'End') {
      const col = cal.days.findIndex((d) => d.compare(day) === 0) % 7;
      focusDay(day.add({ days: e.key === 'Home' ? -col : 6 - col }));
    } else if (e.key === 'Enter' || e.key === ' ') cal.clickSlot(slotInstant(day, 0, cal.tz), true);
    else return;
    e.preventDefault();
  }
</script>

<div bind:this={root} class="ca-evcal__month" role="grid" aria-label={cal.title} aria-rowcount={weeks.length + 1} aria-colcount="7">
  <div class="ca-evcal__weekdays" role="row">
    {#each heads as day (String(day))}
      <div role="columnheader" aria-label={fmtDay(day, cal.locale, cal.tz, { weekday: 'long' })}>{fmtDay(day, cal.locale, cal.tz, { weekday: 'short' })}</div>
    {/each}
  </div>
  {#each weeks as week (String(week[0]))}
    <div class="ca-evcal__week" role="row">
      {#each week as day (String(day))}
        {@const segs = cal.segments(day)}
        {@const max = cal.o.maxPerDay()}
        {@const shown = segs.length > max ? segs.slice(0, max - 1) : segs}
        {@const hidden = segs.length - shown.length}
        <div
          class="ca-evcal__cell"
          role="gridcell"
          data-day={String(day)}
          data-today={day.compare(cal.today) === 0 ? '' : undefined}
          data-outside={day.month !== cal.anchor.month ? '' : undefined}
          tabindex={String(day) === tabStop ? 0 : -1}
          onfocus={(e) => { if (e.target === e.currentTarget) focused = String(day); }}
          onkeydown={(e) => onKey(e, day)}
          onclick={(e) => { if (e.target === e.currentTarget) cal.clickSlot(slotInstant(day, 0, cal.tz), true); }}
          {@attach cal.dnd.dropzone(() => ({
            id: dayZone(day),
            label: longDay(day, cal.locale, cal.tz),
            onDrop: (d) => cal.moveTo(d.data as never, d.to.container),
            navigate: (key) => monthStep(day, key, cal.range),
          }))}
        >
          <span class="ca-evcal__daynum"><span aria-hidden="true">{day.day}</span><span class="ca-sr-only">{longDay(day, cal.locale, cal.tz)}</span></span>
          <div class="ca-evcal__events">
            {#each shown as seg (seg.span.event.id)}
              <EventButton {cal} {seg} {helpId} showTime startZone={dayZone(day)} />
            {/each}
            {#if hidden > 0}
              <button type="button" class="ca-evcal__more" onclick={() => cal.openDay(day)}>{cal.t.more(hidden)}<span class="ca-sr-only">{` ${cal.t.moreOn(longDay(day, cal.locale, cal.tz))}`}</span></button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/each}
</div>
