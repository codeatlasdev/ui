<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import type { CalendarDate, DateValue } from '@internationalized/date';
  import { useLocale, useMessages } from '../i18n/state.svelte.js';
  import { eventCalendar } from '../i18n/groups/eventCalendar.js';
  import Button from '../components/Button/Button.svelte';
  import ToggleGroup from '../components/ToggleGroup/ToggleGroup.svelte';
  import DndLayer from '../components/DragAndDrop/DndLayer.svelte';
  import AgendaView from './AgendaView.svelte';
  import MonthView from './MonthView.svelte';
  import TimeGrid from './TimeGrid.svelte';
  import type { WeekStart } from './model.js';
  import { EventCalendarState } from './state.svelte.js';
  import type { CalendarEvent, CalendarView } from './types.js';
  import './event-calendar.css';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    /** The events, as data. Bindable: a move or a resize replaces the event. */
    events?: CalendarEvent[];
    /** `month`, `week`, `day` or `agenda`. Bindable. */
    view?: CalendarView;
    /** Any day of what is shown (today when unset). Bindable. */
    date?: DateValue;
    /** Views the switcher offers. Default all four. */
    views?: CalendarView[];
    /** Default: the language of the I18nProvider. */
    locale?: string;
    /** IANA zone the days and times are read in. Default: the browser's. */
    timeZone?: string;
    /** 0 = Sunday … 6 = Saturday. Default 1 (Monday). */
    weekStartsOn?: WeekStart;
    /** Minutes of one slot in the week and day views: the step of a move and a resize. Default 30. */
    slotMinutes?: 5 | 10 | 15 | 20 | 30 | 60;
    /** Events can be moved and resized. Default true; one event opts out with `readonly`. */
    editable?: boolean;
    /** Events a month cell lists before `+N more`. Default 3. */
    maxEventsPerDay?: number;
    /** Month view: content under the day number (a total, dots). Text and graphics: the grid keeps one tab stop. */
    day?: Snippet<[{ date: CalendarDate }]>;
    /** Month view: extra class of a day's cell (a holiday tone). */
    dayClass?: (date: CalendarDate) => string | false | null | undefined;
    /** Show the toolbar (title, navigation, view switcher). Default true. */
    toolbar?: boolean;
    /** Accessible name of the calendar. */
    label?: string;
    onEventClick?: (event: CalendarEvent) => void;
    /** An empty day (month) or slot (week, day) was clicked; Enter on a month cell too. */
    onSlotClick?: (slot: { start: Date; allDay: boolean }) => void;
    /** An event was moved or resized: the new one and the one it replaces. */
    onEventChange?: (event: CalendarEvent, previous: CalendarEvent) => void;
    class?: string;
  }

  let {
    events = $bindable([]),
    view = $bindable('month'),
    date = $bindable(),
    views = ['month', 'week', 'day', 'agenda'],
    locale,
    timeZone,
    weekStartsOn = 1,
    slotMinutes = 30,
    editable = true,
    maxEventsPerDay = 3,
    day,
    dayClass,
    toolbar = true,
    label,
    onEventClick,
    onSlotClick,
    onEventChange,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(eventCalendar);
  const lang = useLocale();
  const uid = $props.id();
  const helpId = `${uid}-help`;

  const cal = new EventCalendarState({
    events: () => events,
    setEvents: (e) => (events = e),
    view: () => view,
    setView: (v) => (view = v),
    date: () => date,
    setDate: (d) => (date = d),
    locale: () => locale ?? lang(),
    timeZone: () => timeZone,
    weekStartsOn: () => weekStartsOn,
    slotMinutes: () => slotMinutes,
    editable: () => editable,
    maxPerDay: () => Math.max(2, maxEventsPerDay),
    t: () => t().eventCalendar,
    onEventClick: (e) => onEventClick?.(e),
    onSlotClick: (s) => onSlotClick?.(s),
    onEventChange: (e, p) => onEventChange?.(e, p),
  });

  // The "now" line and today's highlight follow the clock.
  $effect(() => {
    const id = setInterval(() => (cal.now = new Date()), 60_000);
    return () => clearInterval(id);
  });

  const items = $derived(views.map((v) => ({ value: v, label: t().eventCalendar[v] })));
</script>

<section {...rest} class="ca-evcal {className}" aria-label={label ?? t().eventCalendar.label} data-view={view}>
  <DndLayer dnd={cal.dnd} />
  <p id={helpId} class="ca-sr-only">{t().eventCalendar.instructions}</p>
  {#if toolbar}
    <div class="ca-evcal__toolbar" role="toolbar" aria-label={t().eventCalendar.toolbar}>
      <div class="ca-evcal__nav">
        <Button variant="outlined" size="sm" onclick={cal.goToday}>{t().eventCalendar.today}</Button>
        <Button variant="ghost" size="sm" aria-label={t().eventCalendar.previous} onclick={() => cal.go(-1)}>{#snippet leading()}<ChevronLeft size={16} />{/snippet}</Button>
        <Button variant="ghost" size="sm" aria-label={t().eventCalendar.next} onclick={() => cal.go(1)}>{#snippet leading()}<ChevronRight size={16} />{/snippet}</Button>
      </div>
      <h2 class="ca-evcal__title-text">{cal.title}</h2>
      {#if views.length > 1}
        <ToggleGroup {items} size="sm" required value={view} aria-label={t().eventCalendar.view} onchange={(v: string | string[]) => v && cal.setView(v as CalendarView)} />
      {/if}
    </div>
  {/if}
  {#if view === 'month'}
    <MonthView {cal} {helpId} {day} {dayClass} />
  {:else if view === 'agenda'}
    <AgendaView {cal} {helpId} />
  {:else}
    <TimeGrid {cal} {helpId} />
  {/if}
</section>
