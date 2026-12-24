<script lang="ts">
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { monthPicker } from '../../i18n/groups/monthPicker.js';
  import { CalendarDays } from '@lucide/svelte';
  import { CalendarDate, DateFormatter, type DateValue } from '@internationalized/date';
  import { announce } from '../../utils/announce.js';
  import { uid } from '../../utils/index.js';
  import { fieldWidth } from '../../utils/field-width.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import { todayDate } from './date-utils.js';
  import { fieldOptions } from './field-options.js';
  import { FieldState } from './field-state.svelte.js';
  import MonthGrid from './MonthGrid.svelte';
  import PickerPopover from './PickerPopover.svelte';
  import type { DateFieldBaseProps } from './types.js';
  import './date.css';
  const t = useMessages(monthPicker);

  interface Props extends DateFieldBaseProps {
    /** Selected month, always the 1st of it (`new CalendarDate(2026, 3, 1)`). Any other day passed in is read as its month, and a pick writes the 1st. Bindable. */
    value?:        CalendarDate;
    /** Year the grid shows while the field is empty. Defaults to the current year. Bindable. */
    placeholder?:  DateValue;
    /** Popover open state. Bindable. */
    open?:         boolean;
    /** A month that ends before this day is disabled. */
    minValue?:     DateValue;
    /** A month that starts after this day is disabled. */
    maxValue?:     DateValue;
    /** Name for the hidden input (ISO date of the 1st of the month) in native forms. */
    name?:         string;
    /** aria-label of the button that opens the grid. */
    triggerLabel?: string;
    onchange?:     (value: CalendarDate | undefined) => void;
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
    locale: localeProp,
    size         = 'md',
    variant,
    name,
    triggerLabel,
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();
  const dateLocale = useDateLocale(() => localeProp);
  const locale = $derived(dateLocale());

  const id = uid('mp');
  let wrap = $state<HTMLElement | null>(null);
  let triggerEl = $state<HTMLElement | null>(null);
  let root = $state<HTMLElement | null>(null);

  // The field has no typed segments; the shell still wants a FieldState (label click, invalid state).
  const field = new FieldState(fieldOptions(() => ({ locale, disabled, readonly, minValue, maxValue }), {
    mode: 'date',
    getValue: () => value,
    setValue: () => {},
    getPlaceholder: () => placeholder ?? value ?? todayDate(),
    getRoot: () => wrap,
  }));

  const monthOf = (v: DateValue) => new CalendarDate(v.year, v.month, 1);
  const current = $derived(value ? monthOf(value) : undefined);

  const longFmt = $derived(new DateFormatter(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }));
  /** "março de 2026" -> "Março de 2026": only the first letter, so "de" stays lowercase. */
  const longText = (d: CalendarDate) => {
    const text = longFmt.format(new Date(Date.UTC(d.year, d.month - 1, 1)));
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  };

  let grid = $state<ReturnType<typeof MonthGrid>>();

  function pick(m: CalendarDate) {
    if (readonly) return;
    value = m;
    placeholder = m;
    onchange?.(m);
    announce(longText(m));
    close(true);
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) triggerEl?.focus();
  }

  const shownText = $derived(current ? longText(current) : '');
</script>

{#snippet segments()}
  <span class="ca-mp__value" id="{id}-value" data-placeholder={current ? undefined : ''} data-segment="value">{current ? shownText : t().monthPicker.placeholder}</span>
{/snippet}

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
  triggerLabel={triggerLabel ?? t().monthPicker.openGrid}
  bind:triggerEl
  onToggle={() => (open = !open)}
  {name}
  formValue={current?.toString()}
  {segments}
  bind:wrap
/>

<PickerPopover
  {open}
  anchor={triggerEl}
  trigger={triggerEl}
  id="{id}-content"
  label={label ?? t().monthPicker.label}
  onclose={() => close()}
  onopen={() => grid?.focusStart()}
>
  <MonthGrid bind:this={grid} {current} {placeholder} {minValue} {maxValue} {disabled} {locale} onpick={pick} />
</PickerPopover>
