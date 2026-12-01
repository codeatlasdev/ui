<script lang="ts">
  import { fromDate, type CalendarDate } from '@internationalized/date';
  import EventButton from './EventButton.svelte';
  import { fmtDay, fmtHour, fmtTime, longDay } from './format.js';
  import { DAY_MIN, layoutLanes, MIN_DURATION, slotInstant, type Segment } from './model.js';
  import type { EventCalendarState } from './state.svelte.js';
  import { dayZone, gridStep, slotZone } from './zones.js';

  let { cal, helpId }: { cal: EventCalendarState; helpId: string } = $props();

  const slots = $derived(Array.from({ length: DAY_MIN / cal.slot }, (_, i) => i * cal.slot));
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const nowMin = $derived.by(() => {
    const z = fromDate(cal.now, cal.tz);
    return z.hour * 60 + z.minute;
  });
  const timed = (day: CalendarDate) => cal.segments(day).filter((s) => !s.span.allDay);
  const allDay = (day: CalendarDate) => cal.segments(day).filter((s) => s.span.allDay);
  // Plain lookup, read only when a pointer gesture starts.
  const cols: Record<string, HTMLElement> = {};
  // A resize under the pointer: the end shown before it is committed.
  let resizing = $state<{ key: string; endMin: number }>();

  const minuteAt = (col: HTMLElement) => (clientY: number) => {
    const r = col.getBoundingClientRect();
    return Math.max(0, Math.min(DAY_MIN - 1, ((clientY - r.top) / r.height) * DAY_MIN));
  };
  const keyOf = (seg: Segment) => `${seg.span.event.id}@${seg.day}`;

  function startResize(e: PointerEvent, seg: Segment) {
    e.stopPropagation();
    e.preventDefault();
    const col = cols[String(seg.day)];
    const perMin = col.getBoundingClientRect().height / DAY_MIN;
    const y0 = e.clientY;
    const key = keyOf(seg);
    const endAt = (y: number) =>
      Math.max(seg.startMin + MIN_DURATION, Math.min(DAY_MIN, seg.endMin + Math.round((y - y0) / perMin / cal.slot) * cal.slot));
    const move = (m: PointerEvent) => (resizing = { key, endMin: endAt(m.clientY) });
    const stop = (commit: boolean, y: number) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', esc, true);
      resizing = undefined;
      if (commit) cal.resizeBy(seg.span.event, endAt(y) - seg.endMin);
    };
    const up = (u: PointerEvent) => stop(true, u.clientY);
    const cancel = () => stop(false, y0);
    const esc = (k: KeyboardEvent) => k.key === 'Escape' && stop(false, y0);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', esc, true);
  }

  // Open on the working day, not on midnight.
  const scrollToWork = (node: HTMLElement) => {
    node.scrollTop = (node.scrollHeight * 7) / 24;
  };
</script>

<div class="ca-evcal__grid" style="--ca-evcal-cols: {cal.days.length}; --ca-evcal-slot-min: {cal.slot}">
  <div class="ca-evcal__head">
    <div class="ca-evcal__gutter"></div>
    {#each cal.days as day (String(day))}
      <div class="ca-evcal__dayhead" data-today={day.compare(cal.today) === 0 ? '' : undefined}>
        <span>{fmtDay(day, cal.locale, cal.tz, { weekday: 'short' })}</span>
        <span class="ca-evcal__daynum">{day.day}</span>
      </div>
    {/each}
  </div>
  <div class="ca-evcal__allday">
    <div class="ca-evcal__gutter">{cal.t.allDay}</div>
    {#each cal.days as day (String(day))}
      <div
        class="ca-evcal__allday-cell"
        role="group"
        aria-label="{cal.t.allDay}, {longDay(day, cal.locale, cal.tz)}"
        {@attach cal.dnd.dropzone(() => ({
          id: dayZone(day),
          label: `${cal.t.allDay}, ${longDay(day, cal.locale, cal.tz)}`,
          onDrop: (d) => cal.moveTo(d.data as never, d.to.container),
          navigate: (key) => gridStep(day, undefined, key, cal.slot, cal.range),
        }))}
      >
        {#each allDay(day) as seg (seg.span.event.id)}
          <EventButton {cal} {seg} {helpId} startZone={dayZone(day)} />
        {/each}
      </div>
    {/each}
  </div>
  <div class="ca-evcal__body" {@attach scrollToWork}>
    <div class="ca-evcal__gutter" aria-hidden="true">
      {#each hours as h (h)}<span class="ca-evcal__hour">{h ? fmtHour(slotInstant(cal.anchor, h * 60, cal.tz), cal.locale, cal.tz) : ''}</span>{/each}
    </div>
    {#each cal.days as day (String(day))}
      <div class="ca-evcal__col" role="group" aria-label={longDay(day, cal.locale, cal.tz)} data-today={day.compare(cal.today) === 0 ? '' : undefined} {@attach (n) => { cols[String(day)] = n; }}>
        {#each slots as m (m)}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class="ca-evcal__slot"
            data-hour={m % 60 === 0 ? '' : undefined}
           
            onclick={() => cal.clickSlot(slotInstant(day, m, cal.tz), false)}
            {@attach cal.dnd.dropzone(() => ({
              id: slotZone(day, m),
              label: `${longDay(day, cal.locale, cal.tz)}, ${fmtTime(slotInstant(day, m, cal.tz), cal.locale, cal.tz)}`,
              onDrop: (d) => cal.moveTo(d.data as never, d.to.container),
              navigate: (key) => gridStep(day, m, key, cal.slot, cal.range),
            }))}
          ></div>
        {/each}
        {#each layoutLanes(timed(day)) as p (p.seg.span.event.id)}
          {@const end = resizing?.key === keyOf(p.seg) ? resizing.endMin : p.seg.endMin}
          <EventButton
            {cal}
            seg={p.seg}
            {helpId}
            startZone={slotZone(day, cal.snap(p.seg.startMin))}
            minuteAt={(y) => minuteAt(cols[String(day)])(y)}
            onResizeStart={(e) => startResize(e, p.seg)}
            class="ca-evcal__placed"
            style="--ca-evcal-start: {p.seg.startMin}; --ca-evcal-end: {end}; --ca-evcal-lane: {p.lane}; --ca-evcal-lanes: {p.lanes}"
          />
        {/each}
        {#if day.compare(cal.today) === 0}
          <div class="ca-evcal__now" aria-hidden="true" style="--ca-evcal-start: {nowMin}"></div>
        {/if}
      </div>
    {/each}
  </div>
</div>
