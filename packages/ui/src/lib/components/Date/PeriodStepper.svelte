<script lang="ts">
  /**
   * PeriodStepper: previous, the period, next. One day, week, month or year at a time, for a dashboard or a
   * statement. The label opens the matching picker and keeps one width, so the buttons do not move.
   *
   *   <PeriodStepper bind:value={month} maxValue={today(getLocalTimeZone())} />
   */
  import './period-stepper.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import {
    CalendarDate, endOfMonth, endOfWeek, endOfYear, startOfMonth, startOfWeek, startOfYear, type DateValue,
  } from '@internationalized/date';
  import { periodStepper } from '../../i18n/groups/periodStepper.js';
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { announce } from '../../utils/announce.js';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuRadioGroup from '../DropdownMenu/DropdownMenuRadioGroup.svelte';
  import DropdownMenuRadioItem from '../DropdownMenu/DropdownMenuRadioItem.svelte';
  import Calendar from './Calendar.svelte';
  import { todayDate } from './date-utils.js';
  import MonthGrid from './MonthGrid.svelte';
  import PickerPopover from './PickerPopover.svelte';

  type Granularity = 'day' | 'week' | 'month' | 'year';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onchange'> {
    /** How far a step goes. Default `month`. */
    granularity?: Granularity;
    /** A day in the shown period (its first day after a step). Today when empty. Bindable. */
    value?: CalendarDate;
    /** No step or pick to a period that ends before this day. */
    minValue?: DateValue;
    /** No step or pick to a period that starts after this day. */
    maxValue?: DateValue;
    /** Language of the label and the first day of the week. Default: the app's, `pt-BR` while it chose none. */
    locale?: string;
    onchange?: (value: CalendarDate) => void;
    class?: string;
  }

  let {
    granularity = 'month', value = $bindable(), minValue, maxValue, locale: localeProp, onchange,
    class: className = '', ...rest
  }: Props = $props();

  const t = useMessages(periodStepper);
  const appLocale = useDateLocale(() => undefined);
  const locale = $derived(localeProp ?? appLocale());
  const uid = $props.id();

  const date = $derived(value ?? todayDate());
  const startOf = (d: CalendarDate): CalendarDate =>
    granularity === 'day' ? d
    : granularity === 'week' ? startOfWeek(d, locale) as CalendarDate
    : granularity === 'month' ? startOfMonth(d)
    : startOfYear(d);
  const endOf = (d: CalendarDate): CalendarDate =>
    granularity === 'day' ? d
    : granularity === 'week' ? endOfWeek(d, locale) as CalendarDate
    : granularity === 'month' ? endOfMonth(d)
    : endOfYear(d);
  const step = (by: 1 | -1) => startOf(date.add({ [`${granularity}s`]: by }));
  const atStart = $derived(!!minValue && endOf(step(-1)).compare(minValue) < 0);
  const atEnd = $derived(!!maxValue && step(1).compare(maxValue) > 0);

  function text(d: CalendarDate): string {
    const utc = (x: CalendarDate) => new Date(Date.UTC(x.year, x.month - 1, x.day));
    const format = new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      year: 'numeric',
      ...(granularity !== 'year' && { month: granularity === 'month' ? 'long' : 'short' }),
      ...((granularity === 'day' || granularity === 'week') && { day: 'numeric' }),
      ...(granularity === 'day' && { weekday: 'short' }),
    });
    const out = granularity === 'week' ? format.formatRange(utc(startOf(d)), utc(endOf(d))) : format.format(utc(d));
    return out.charAt(0).toLocaleUpperCase(locale) + out.slice(1);
  }
  const shown = $derived(text(date));

  function go(next: CalendarDate) {
    open = false;
    if (value && next.compare(value) === 0) return;
    value = next;
    announce(text(next));
    onchange?.(next);
  }

  let open = $state(false);
  let trigger = $state<HTMLElement | null>(null);
  let months = $state<ReturnType<typeof MonthGrid>>();
  // Ten years back and none ahead unless the bounds say otherwise.
  const years = $derived.by(() => {
    const first = minValue?.year ?? date.year - 10;
    const last = maxValue?.year ?? Math.max(date.year, todayDate().year);
    return Array.from({ length: Math.max(1, last - first + 1) }, (_, i) => last - i);
  });
  const close = (restore = false) => {
    open = false;
    if (restore) trigger?.focus();
  };
</script>

<div {...rest} class="ca-period {className}" data-granularity={granularity}>
  <button type="button" class="ca-period__step" aria-label={t().periodStepper.previous[granularity]} disabled={atStart} onclick={() => go(step(-1))}>
    <ChevronLeft size={18} aria-hidden="true" />
  </button>
  {#if granularity === 'year'}
    <DropdownMenu align="center">
      {#snippet triggerChild(props)}
        <button {...props} type="button" class="ca-period__label" title={t().periodStepper.choose.year}>{shown}</button>
      {/snippet}
      <DropdownMenuRadioGroup value={String(date.year)} onValueChange={(y) => go(new CalendarDate(Number(y), 1, 1))}>
        {#each years as y (y)}<DropdownMenuRadioItem class="ca-period__year" value={String(y)}>{y}</DropdownMenuRadioItem>{/each}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  {:else}
    <button
      bind:this={trigger}
      type="button"
      class="ca-period__label"
      title={t().periodStepper.choose[granularity]}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? `${uid}-picker` : undefined}
      onclick={() => (open = !open)}
    >{shown}</button>
  {/if}
  <button type="button" class="ca-period__step" aria-label={t().periodStepper.next[granularity]} disabled={atEnd} onclick={() => go(step(1))}>
    <ChevronRight size={18} aria-hidden="true" />
  </button>
</div>

{#if granularity !== 'year'}
  <PickerPopover
    {open}
    anchor={trigger}
    {trigger}
    id="{uid}-picker"
    label={t().periodStepper.choose[granularity]}
    onclose={() => close()}
    onopen={(content) => {
      if (months) months.focusStart();
      else content.querySelector<HTMLElement>('[data-ca-day][tabindex="0"], [tabindex="0"]')?.focus({ preventScroll: true });
    }}
  >
    {#if granularity === 'month'}
      <MonthGrid
        bind:this={months}
        current={startOfMonth(date)}
        {minValue}
        {maxValue}
        {locale}
        onpick={(m) => { go(m); close(true); }}
      />
    {:else}
      <Calendar
        value={date}
        {minValue}
        {maxValue}
        {locale}
        label={t().periodStepper.choose[granularity]}
        onchange={(d) => { if (d) { go(startOf(d as CalendarDate)); close(true); } }}
      />
    {/if}
  </PickerPopover>
{/if}
