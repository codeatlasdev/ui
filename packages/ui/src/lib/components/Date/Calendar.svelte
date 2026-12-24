<script lang="ts">
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import type { DateValue } from '@internationalized/date';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import { calendarOptions } from './calendar-options.js';
  import type { CalendarBaseProps } from './types.js';
  import './date.css';
  const t = useMessages(calendar);

  interface Props extends CalendarBaseProps {
    /** Selected date. Bindable. */
    value?:         DateValue;
    /** Controls the visible month when no value is set. Bindable. */
    placeholder?:   DateValue;
    onchange?:      (value: DateValue | undefined) => void;
  }

  let {
    value        = $bindable(),
    placeholder  = $bindable(),
    minValue,
    maxValue,
    disabled     = false,
    readonly     = false,
    locale: localeProp,
    weekStartsOn,
    numberOfMonths = 1,
    fixedWeeks   = false,
    fill         = false,
    isDateDisabled,
    isDateUnavailable,
    label,
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  const dateLocale = useDateLocale(() => localeProp);
  const locale = $derived(dateLocale());

  const cal = new CalendarState(calendarOptions(
    () => ({ minValue, maxValue, disabled, readonly, locale, weekStartsOn, numberOfMonths, fixedWeeks, isDateDisabled, isDateUnavailable }),
    {
      mode: 'single',
      getValue: () => value,
      getPlaceholder: () => placeholder,
      setPlaceholder: (d) => (placeholder = d),
      commit: (d) => {
        value = d;
        placeholder = d;
        onchange?.(d);
      },
      getLabel: () => label ?? t().calendar.label,
    },
  ));

  // A selected date always drives the visible month.
  $effect(() => {
    if (value && placeholder !== value) placeholder = value;
  });
</script>

<CalendarFrame {...rest} state={cal} {disabled} {readonly} {fill} standalone class={className} />
