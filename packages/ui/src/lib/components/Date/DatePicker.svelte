<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import { CalendarDays } from '@lucide/svelte';
  import type { DateValue } from '@internationalized/date';
  import { announce } from '../../utils/announce.js';
  import { uid } from '../../utils/index.js';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import { fieldWidth } from '../../utils/field-width.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import { defaultDate, focusOwnDay } from './date-utils.js';
  import { fieldOptions } from './field-options.js';
  import { FieldState } from './field-state.svelte.js';
  import PickerPopover from './PickerPopover.svelte';
  import type { CalendarPickerBaseProps } from './types.js';
  import './date.css';
  const t = useMessages(calendar);

  interface Props extends CalendarPickerBaseProps {
    /** Selected date. Bindable. */
    value?:        DateValue;
    /** Name for the hidden input (ISO string) in native forms. */
    name?:         string;
    /** Adds hour/minute segments to the field. Default 'day'. */
    granularity?:  'day' | 'hour' | 'minute' | 'second';
    closeOnDateSelect?: boolean;
    /** A "Clear date" button while there is a value: back to no date, `onchange(undefined)` (#1210). */
    clearable?:    boolean;
    onchange?:     (value: DateValue | undefined) => void;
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
    minValue,
    maxValue,
    locale       = 'pt-BR',
    weekStartsOn = 1,
    granularity  = 'day',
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

  const id = uid('dp');

  let wrap = $state<HTMLElement | null>(null);
  let triggerEl = $state<HTMLElement | null>(null);

  const basePlaceholder = $derived(
    placeholder ?? defaultDate({ value, granularity, minValue, maxValue }),
  );

  function commit(v: DateValue | undefined) {
    value = v;
    if (v) placeholder = v;
    onchange?.(v);
  }

  const field = new FieldState(fieldOptions(() => ({ locale, disabled, readonly, minValue, maxValue }), {
    mode: 'date',
    getValue: () => value,
    setValue: (v) => commit(v as DateValue | undefined),
    getPlaceholder: () => basePlaceholder,
    getGranularity: () => granularity,
    getRoot: () => wrap,
  }));
  $effect(() => field.sync(value));

  const cal = new CalendarState({
    mode: 'single',
    getValue: () => value,
    getRange: () => ({ start: undefined, end: undefined }),
    getPlaceholder: () => placeholder ?? value,
    setPlaceholder: (d) => (placeholder = d),
    commit,
    onSelect: () => {
      if (closeOnDateSelect) close(true);
    },
    getMin: () => minValue,
    getMax: () => maxValue,
    getDisabled: () => disabled,
    getReadonly: () => readonly,
    getLocale: () => locale,
    getWeekStartsOn: () => weekStartsOn,
    getNumberOfMonths: () => numberOfMonths,
    getFixedWeeks: () => false,
    getIsDateDisabled: () => isDateDisabled,
    getIsDateUnavailable: () => isDateUnavailable,
    getLabel: () => label ?? t().calendar.label,
    announce,
  });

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
  hasValue={!!value}
  {name}
  formValue={value?.toString()}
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
