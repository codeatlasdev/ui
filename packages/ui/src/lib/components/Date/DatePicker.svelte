<script lang="ts" generics="V extends DateInput = DateValue">
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import { CalendarDays } from '@lucide/svelte';
  import type { DateValue } from '@internationalized/date';
  import { dateText, toDateValue, type DateInput, type DateOutput } from './date-text.svelte.js';
  import { uid } from '../../utils/index.js';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import { calendarOptions } from './calendar-options.js';
  import { fieldWidth } from '../../utils/field-width.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import { defaultDate, focusOwnDay, hasTime } from './date-utils.js';
  import { withTime } from './with-time.js';
  import { fieldOptions } from './field-options.js';
  import { FieldState } from './field-state.svelte.js';
  import PickerPopover from './PickerPopover.svelte';
  import type { CalendarPickerBaseProps } from './types.js';
  import './date.css';
  const t = useMessages(calendar);

  interface Props extends Omit<CalendarPickerBaseProps, 'minValue' | 'maxValue'> {
    /** Selected date. Bindable. A string is ISO text in and out (`""` is empty). */
    value?:        V;
    minValue?:     DateInput;
    maxValue?:     DateInput;
    /** Name for the hidden input (ISO string) in native forms. */
    name?:         string;
    /** Adds hour/minute segments to the field. Default 'day'. */
    granularity?:  'day' | 'hour' | 'minute' | 'second';
    /** With a `granularity` finer than a day: the time (`"09:00"`) of a day picked in the calendar. @default "00:00" */
    defaultTime?:  string;
    closeOnDateSelect?: boolean;
    /** A "Clear date" button while there is a value: back to no date, `onchange(undefined)` (#1210). */
    clearable?:    boolean;
    onchange?:     (value: DateOutput<V> | undefined) => void;
  }

  let {
    label,
    hideLabel    = false,
    width,
    description,
    error,
    disabled     = false,
    required     = false,
    readonly     = false,
    value        = $bindable(),
    placeholder  = $bindable(),
    open         = $bindable(false),
    minValue: min,
    maxValue: max,
    locale: localeProp,
    weekStartsOn,
    granularity  = 'day',
    defaultTime,
    numberOfMonths = 1,
    isDateDisabled,
    isDateUnavailable,
    closeOnDateSelect = true,
    size         = 'md',
    variant,
    name,
    triggerLabel,
    clearable    = false,
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  const dateLocale = useDateLocale(() => localeProp);
  const locale = $derived(dateLocale());

  const id = uid('dp');

  let wrap = $state<HTMLElement | null>(null);
  let triggerEl = $state<HTMLElement | null>(null);

  const text = dateText(() => [value], () => granularity);
  const date = $derived(toDateValue(value));
  const minValue = $derived(toDateValue(min));
  const maxValue = $derived(toDateValue(max));

  const basePlaceholder = $derived(
    placeholder ?? defaultDate({ value: date, granularity, minValue, maxValue }),
  );

  function commit(v: DateValue | undefined) {
    // Sent from here, not read back: a function binding may update later.
    const out = text.out(v);
    value = out as V;
    if (v) placeholder = v;
    onchange?.(out as DateOutput<V> | undefined);
  }

  const field = new FieldState(fieldOptions(() => ({ locale, disabled, readonly, minValue, maxValue }), {
    mode: 'date',
    getValue: () => date,
    setValue: (v) => commit(v as DateValue | undefined),
    getPlaceholder: () => basePlaceholder,
    getGranularity: () => granularity,
    getRoot: () => wrap,
  }));
  $effect(() => field.sync(date));

  const cal = new CalendarState(calendarOptions(
    () => ({ minValue, maxValue, disabled, readonly, locale, weekStartsOn, numberOfMonths, isDateDisabled, isDateUnavailable }),
    {
      mode: 'single',
      getValue: () => date,
      getPlaceholder: () => placeholder ?? date,
      setPlaceholder: (d) => (placeholder = d),
      // A pick on a field without a time yet gets one: the value is never date-only here (#2830).
      commit: (v) => commit(granularity === 'day' || (date && hasTime(date)) ? v : withTime(v, defaultTime)),
      onSelect: () => {
        if (closeOnDateSelect) close(true);
      },
      getLabel: () => label ?? t().calendar.label,
    },
  ));

  /** The clear button leaves the DOM with the value: focus moves to the calendar trigger. */
  function clear() {
    commit(undefined);
    triggerEl?.focus();
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) triggerEl?.focus();
  }
</script>

<DateFieldShell
  {...rest}
  {id}
  {field}
  {label}
  {hideLabel}
  width={fieldWidth(width)}
  {description}
  {error}
  {disabled}
  {readonly}
  {required}
  {size}
  {variant}
  class={className}
  {open}
  triggerIcon={CalendarDays}
  triggerLabel={triggerLabel ?? t().calendar.openCalendar}
  bind:triggerEl
  onToggle={() => (open = !open)}
  onClear={clearable ? clear : undefined}
  clearLabel={t().calendar.clearDate}
  hasValue={!!date}
  {name}
  formValue={date?.toString()}
  bind:wrap
/>

<PickerPopover
  {open}
  anchor={triggerEl}
  trigger={triggerEl}
  id="{id}-content"
  label={label ?? t().calendar.label}
  onclose={() => close()}
  onopen={focusOwnDay}
>
  <CalendarFrame state={cal} {disabled} {readonly} />
</PickerPopover>
