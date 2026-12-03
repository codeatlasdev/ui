<script lang="ts">
  import { parseDate, toCalendarDate, type DateValue } from '@internationalized/date';
  import type { ComponentProps } from 'svelte';
  import TextField from '../TextField/TextField.svelte';
  import { uid } from '../../utils/index.js';
  import { fieldWidth } from '../../utils/field-width.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import { defaultDate } from './date-utils.js';
  import { fieldOptions } from './field-options.js';
  import { FieldState } from './field-state.svelte.js';
  import type { DateFieldNamedProps } from './types.js';
  import './date.css';

  interface Props extends DateFieldNamedProps {
    /** Selected date. Bindable. */
    value?:        DateValue;
    /** Starting point of an empty field (decides the segment format). Bindable. */
    placeholder?:  DateValue;
    minValue?:     DateValue;
    maxValue?:     DateValue;
    /** Adds hour/minute(/second) segments. Default 'day'. */
    granularity?:  'day' | 'hour' | 'minute' | 'second';
    hourCycle?:    12 | 24;
    /**
     * The system date picker (`<input type="date">`, a wheel on a phone) instead of typed segments, with `min` and
     * `max` from `minValue` / `maxValue`; `value` stays a `DateValue` (a `CalendarDate`). Day granularity only (#1216).
     */
    native?:       boolean;
    onchange?:     (value: DateValue | undefined) => void;
  }

  let {
    label,
    hideLabel    = false,
    width,
    description,
    error,
    disabled    = false,
    required    = false,
    readonly    = false,
    value       = $bindable(),
    placeholder = $bindable(),
    minValue,
    maxValue,
    locale      = 'pt-BR',
    granularity = 'day',
    hourCycle,
    size        = 'md',
    variant,
    name,
    native      = false,
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  /** `YYYY-MM-DD`, the only format `<input type="date">` reads and writes. */
  const iso = (v: DateValue | undefined) => (v ? toCalendarDate(v).toString() : undefined);

  function commitNative(raw: string) {
    const next = raw ? parseDate(raw) : undefined;
    value = next;
    if (next) placeholder = next;
    onchange?.(next);
  }

  const id = uid('df');

  let wrap = $state<HTMLElement | null>(null);

  // Empty field: the placeholder decides the segment format and the base for typed values.
  const basePlaceholder = $derived(
    placeholder ?? defaultDate({ granularity, minValue, maxValue }),
  );

  const field = new FieldState(fieldOptions(() => ({ locale, disabled, readonly, minValue, maxValue }), {
    mode: 'date',
    getValue: () => value,
    setValue: (v) => {
      value = v as DateValue | undefined;
      if (v) placeholder = v as DateValue;
      onchange?.(value);
    },
    getPlaceholder: () => basePlaceholder,
    getGranularity: () => granularity,
    getHourCycle: () => hourCycle,
    getRoot: () => wrap,
  }));

  $effect(() => field.sync(value));
  // The native branch is an `<input>`: the segment group's attribute type is read as the input's.
  const nativeRest = $derived(rest as ComponentProps<typeof TextField>);
</script>

{#if native && granularity === 'day'}
  <TextField
    {...nativeRest}
    type="date"
    class="ca-date-native {className}"
    {label}
    {hideLabel}
    {width}
    {description}
    {error}
    {disabled}
    {required}
    {readonly}
    {size}
    {variant}
    {name}
    value={iso(value) ?? ''}
    min={iso(minValue)}
    max={iso(maxValue)}
    onchange={commitNative}
  />
{:else}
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
  {name}
  formValue={value?.toString()}
  bind:wrap
/>
{/if}
