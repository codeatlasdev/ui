<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import type { DateValue } from '@internationalized/date';
  import { announce } from '../../utils/announce.js';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import type { WeekStart } from './date-utils.js';
  import type { DateRange } from './types.js';
  import './date.css';
  const t = useMessages(calendar);

  /** Other attributes go to the root `<CalendarFrame>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof CalendarFrame>, 'value' | 'placeholder' | 'minValue' | 'maxValue' | 'disabled' | 'readonly' | 'locale' | 'weekStartsOn' | 'numberOfMonths' | 'fixedWeeks' | 'fill' | 'isDateDisabled' | 'isDateUnavailable' | 'label' | 'onchange' | 'class' | 'state' | 'range' | 'standalone' | 'children'> {
    /** Selected range. Bindable. `start`/`end` are undefined until chosen. */
    value?:         DateRange;
    placeholder?:   DateValue;
    minValue?:      DateValue;
    maxValue?:      DateValue;
    disabled?:      boolean;
    readonly?:      boolean;
    locale?:        string;
    /** 0 = Sunday … 6 = Saturday. Default 1 (Monday). */
    weekStartsOn?:  WeekStart;
    numberOfMonths?: number;
    fixedWeeks?:    boolean;
    /**
     * Take the full width of the container instead of sizing to the content: the seven columns (and the
     * months) share it, and a day keeps its square size, centred in its column. Adds `.ca-cal--fill`.
     */
    fill?:          boolean;
    isDateDisabled?:    (date: DateValue) => boolean;
    isDateUnavailable?: (date: DateValue) => boolean;
    /** Screen-reader label; the visible month/year is appended automatically. */
    label?:         string;
    onchange?:      (value: DateRange) => void;
    class?:         string;
  }

  let {
    value        = $bindable({ start: undefined, end: undefined }),
    placeholder  = $bindable(),
    minValue,
    maxValue,
    disabled     = false,
    readonly     = false,
    locale       = 'pt-BR',
    weekStartsOn = 1,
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

  const cal = new CalendarState({
    mode: 'range',
    getValue: () => undefined,
    getRange: () => value,
    getPlaceholder: () => placeholder,
    setPlaceholder: (d) => (placeholder = d),
    commitRange: (r) => {
      value = r;
      if (r.start) placeholder = r.start;
      // the range is only reported once both ends are chosen
      if (r.start && r.end) onchange?.(r);
    },
    getMin: () => minValue,
    getMax: () => maxValue,
    getDisabled: () => disabled,
    getReadonly: () => readonly,
    getLocale: () => locale,
    getWeekStartsOn: () => weekStartsOn,
    getNumberOfMonths: () => numberOfMonths,
    getFixedWeeks: () => fixedWeeks,
    getIsDateDisabled: () => isDateDisabled,
    getIsDateUnavailable: () => isDateUnavailable,
    getLabel: () => label ?? t().calendar.rangeLabel,
    announce,
  });
</script>

<CalendarFrame {...rest} state={cal} {disabled} {readonly} {fill} range standalone class={className} />
