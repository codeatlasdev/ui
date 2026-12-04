<script lang="ts">
  import { CalendarDate } from '@internationalized/date';
  import EventCalendar from './EventCalendar.svelte';
  import type { CalendarEvent, CalendarView } from './types.js';

  let {
    events: initial = [],
    view = 'month',
    timeZone = 'UTC',
    locale = 'en',
    weekStartsOn = 1,
    editable = true,
    maxEventsPerDay,
    changes = [],
    clicks = [],
    slots = [],
  }: {
    events?: CalendarEvent[];
    view?: CalendarView;
    timeZone?: string;
    locale?: string;
    weekStartsOn?: 0 | 1;
    editable?: boolean;
    maxEventsPerDay?: number;
    changes?: { event: CalendarEvent; previous: CalendarEvent }[];
    clicks?: CalendarEvent[];
    slots?: { start: Date; allDay: boolean }[];
  } = $props();

  // svelte-ignore state_referenced_locally
  let events = $state(initial);
  // svelte-ignore state_referenced_locally
  let shown = $state(view);
  let date = $state(new CalendarDate(2026, 11, 18));
</script>

<EventCalendar
  bind:events
  bind:view={shown}
  bind:date
  {timeZone}
  {locale}
  {weekStartsOn}
  {editable}
  {maxEventsPerDay}
  onEventClick={(e) => clicks.push(e)}
  onSlotClick={(s) => slots.push(s)}
  onEventChange={(event, previous) => changes.push({ event, previous })}
/>
<output data-testid="state">{shown} {date.toString()} {events.map((e) => `${e.id}=${String(e.start)}`).join(' ')}</output>
