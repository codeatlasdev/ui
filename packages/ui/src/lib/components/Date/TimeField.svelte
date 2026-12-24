<script lang="ts">
  import { Time } from '@internationalized/date';
  import { uid } from '../../utils/index.js';
  import { fieldWidth } from '../../utils/field-width.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import { fieldOptions } from './field-options.js';
  import { FieldState } from './field-state.svelte.js';
  import type { DateFieldNamedProps, TimeValue } from './types.js';
  import './date.css';
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';

  interface Props extends DateFieldNamedProps {
    /** Selected time. Bindable. Use `new Time(h, m)` from `@internationalized/date`. */
    value?:        Time;
    /** Starting point of an empty field. Bindable. */
    placeholder?:  TimeValue;
    minValue?:     TimeValue;
    maxValue?:     TimeValue;
    /** Default 'minute'. */
    granularity?:  'hour' | 'minute' | 'second';
    /** Default follows the locale (`en-US` → 12h, `pt-BR` → 24h). */
    hourCycle?:    12 | 24;
    onchange?:     (value: Time | undefined) => void;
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
    locale: localeProp,
    granularity = 'minute',
    hourCycle,
    size        = 'md',
    variant,
    name,
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  const dateLocale = useDateLocale(() => localeProp);
  const locale = $derived(dateLocale());

  const id = uid('tmf');

  let wrap = $state<HTMLElement | null>(null);

  const basePlaceholder = $derived(placeholder ?? new Time(0, 0, 0));

  const field = new FieldState(fieldOptions(() => ({ locale, disabled, readonly, minValue, maxValue }), {
    mode: 'time',
    getValue: () => value,
    setValue: (v) => {
      value = v as Time | undefined;
      if (v) placeholder = v as Time;
      onchange?.(value);
    },
    getPlaceholder: () => basePlaceholder,
    getGranularity: () => granularity,
    getHourCycle: () => hourCycle,
    getRoot: () => wrap,
  }));

  $effect(() => field.sync(value));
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
  {name}
  formValue={value?.toString()}
  bind:wrap
/>
