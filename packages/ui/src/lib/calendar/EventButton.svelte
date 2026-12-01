<script lang="ts">
  import { on } from 'svelte/events';
  import { fmtTime, timeRange } from './format.js';
  import type { Segment } from './model.js';
  import type { EventCalendarState } from './state.svelte.js';

  interface Props {
    cal: EventCalendarState;
    seg: Segment;
    /** Zone a keyboard lift starts on: where the event sits. */
    startZone: string;
    /** Show the start time before the title (month and all-day rows of timed events). */
    showTime?: boolean;
    /** The minute of the day under a pointer, in a time grid; a lifted event keeps where it was grabbed. */
    minuteAt?: (clientY: number) => number;
    /** The agenda lists events and does not move them. */
    drag?: boolean;
    /** The end handle of a time grid (a resize by pointer). */
    onResizeStart?: (e: PointerEvent) => void;
    helpId: string;
    class?: string;
    /** Custom properties of a time grid: `--ca-evcal-start`, `--ca-evcal-end`, lane. */
    style?: string;
  }

  let { cal, seg, startZone, showTime = false, minuteAt, drag = true, onResizeStart, helpId, class: className = '', style }: Props = $props();

  const ev = $derived(seg.span.event);
  const editable = $derived(drag && cal.canEdit(ev));
  const when = $derived(timeRange(seg, cal.locale, cal.tz));
  const startTime = $derived(seg.first && !seg.span.allDay ? fmtTime(seg.span.start, cal.locale, cal.tz) : '');
  // What the visible text leaves out. The name is the visible text first (WCAG 2.5.3), then this.
  const detail = $derived(
    [seg.span.allDay ? cal.t.allDay : showTime ? '' : when, seg.first && seg.last ? '' : cal.t.continues].filter(Boolean).join(', ')
  );
  // Where the event was grabbed: read when it drops (see `EventCalendarState.moveTo`).
  const grab = { minute: 0 };

  function press(e: PointerEvent) {
    grab.minute = minuteAt ? minuteAt(e.clientY) : seg.startMin;
  }

  function key(e: KeyboardEvent) {
    // Enter opens the event; the lift (Space) is the engine's, and it would take Enter too.
    if (e.key === 'Enter') e.stopImmediatePropagation();
    if (!editable) return;
    if (e.key === ' ') grab.minute = seg.startMin;
    if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !seg.span.allDay && seg.last) {
      e.preventDefault();
      e.stopPropagation();
      cal.resizeBy(ev, e.key === 'ArrowDown' ? cal.slot : -cal.slot);
    }
  }
</script>

<button
  type="button"
  class="ca-evcal__event {className}"
  data-color={ev.color ?? 'brand'}
  data-all-day={seg.span.allDay ? '' : undefined}
  data-continues-before={seg.first ? undefined : ''}
  data-continues-after={seg.last ? undefined : ''}
  data-readonly={editable ? undefined : ''}
  {style}
  title={ev.description ? `${ev.title}: ${ev.description}` : undefined}
  aria-describedby={editable ? helpId : undefined}
  onclick={() => cal.open(ev)}
  onpointerdowncapture={press}
  onkeydowncapture={key}
  onkeyup={(e) => {
    if (editable && e.key === ' ') e.preventDefault();
  }}
  {@attach cal.dnd.draggable(() => ({
    id: `${ev.id}@${seg.day}`,
    label: ev.title,
    data: { eventId: ev.id, day: seg.day, grab },
    disabled: !editable,
    startZone,
  }))}
>
  {#if showTime && startTime}<span class="ca-evcal__time">{startTime}</span>{/if}
  <span class="ca-evcal__title">{ev.title}</span>
  {#if detail}<span class="ca-sr-only">, {detail}</span>{/if}
  {#if !seg.span.allDay && seg.last && onResizeStart && editable}
    <span class="ca-evcal__resize" aria-hidden="true" {@attach (n) => on(n, 'pointerdown', onResizeStart)}></span>
  {/if}
</button>
