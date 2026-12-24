<script lang="ts">
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import type { DateValue } from '@internationalized/date';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import { calendarOptions } from './calendar-options.js';
  import type { CalendarBaseProps, DateRange } from './types.js';
  import './date.css';
  const t = useMessages(calendar);

  interface Props extends CalendarBaseProps {
    /** Selected range. Bindable. `start`/`end` are undefined until chosen. */
    value?:         DateRange;
    placeholder?:   DateValue;
    onchange?:      (value: DateRange) => void;
  }

  let {
    value        = $bindable({ start: undefined, end: undefined }),
    placeholder  = $bindable(),
    minValue,
    maxValue,
    disabled     = false,
    readonly     = false,
    locale: localeProp,
    weekStartsOn,
    numberOfMonths = 2,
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
      mode: 'range',
      getRange: () => value,
      getPlaceholder: () => placeholder,
      setPlaceholder: (d) => (placeholder = d),
      commitRange: (r) => {
        value = r;
        if (r.start) placeholder = r.start;
        // the range is only reported once both ends are chosen
        if (r.start && r.end) onchange?.(r);
      },
      getLabel: () => label ?? t().calendar.rangeLabel,
    },
  ));
</script>

<CalendarFrame {...rest} state={cal} {disabled} {readonly} {fill} range standalone class={className} />
