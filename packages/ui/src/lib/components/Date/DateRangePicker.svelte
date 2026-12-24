<script lang="ts" generics="V extends DateInput = DateValue">
  import { useDateLocale } from '../../i18n/date-locale.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import { dateRangePicker } from '../../i18n/groups/dateRangePicker.js';
  import { CalendarRange } from '@lucide/svelte';
  import Button from '../Button/Button.svelte';
  import DateRangeButton from './DateRangeButton.svelte';
  import RangePresets from './RangePresets.svelte';
  import type { DateValue } from '@internationalized/date';
  import { uid } from '../../utils/index.js';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import { calendarOptions } from './calendar-options.js';
  import { dateText, toDateValue, type DateInput, type DateOutput } from './date-text.svelte.js';
  import DateSegments from './DateSegments.svelte';
  import { fieldWidth } from '../../utils/field-width.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import { defaultDate, focusOwnDay, type FullRange } from './date-utils.js';
  import { rangeFields } from './range-fields.svelte.js';
  import PickerPopover from './PickerPopover.svelte';
  import type { CalendarPickerBaseProps, DateRange, DateRangePreset, DateRangePresetId } from './types.js';
  import './date.css';
  const t = useMessages(calendar, dateRangePicker);

  interface Props extends Omit<CalendarPickerBaseProps, 'minValue' | 'maxValue'> {
    /** Selected range. Bindable. String ends are ISO text in and out (`""` is empty). */
    value?:        { start: V | undefined; end: V | undefined };
    minValue?:     DateInput;
    maxValue?:     DateInput;
    closeOnRangeSelect?: boolean;
    /** A "Clear dates" button while either end is set: both ends go back to empty (#1210). */
    clearable?:    boolean;
    /**
     * Shortcut ranges listed beside the calendar (#1139). `true`: today, last 7 days, last 30 days, this month and
     * last month, labelled from the catalog. An array mixes built-in ids (`'yesterday'`, `'last90Days'`,
     * `'thisYear'`, …) with `{ label, range }`, `range` being a `{ start, end }` or a function of today. Ranges are
     * clamped to `minValue` / `maxValue` (one wholly outside is disabled). Picking one sets both ends, calls
     * `onchange` once and closes like a completed range; the one equal to the value is `aria-pressed`.
     */
    presets?:      boolean | readonly (DateRangePresetId | DateRangePreset)[];
    /** The day presets count from. Default: today in `timeZone`. */
    today?:        DateValue;
    /** IANA time zone of "today" for presets (`'America/Sao_Paulo'`). Default: the browser's. */
    timeZone?:     string;
    /**
     * `field` (default): the segmented form field. `button`: one small button that shows the range and opens the same
     * presets and calendar, for a toolbar or a report header. The button's name is the label and the range.
     */
    trigger?:      'field' | 'button';
    onchange?:     (value: { start: DateOutput<V> | undefined; end: DateOutput<V> | undefined }) => void;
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
    value        = $bindable({ start: undefined, end: undefined }),
    placeholder  = $bindable(),
    open         = $bindable(false),
    minValue: min,
    maxValue: max,
    locale: localeProp,
    weekStartsOn,
    numberOfMonths = 2,
    isDateDisabled,
    isDateUnavailable,
    closeOnRangeSelect = true,
    size         = 'md',
    variant,
    triggerLabel,
    clearable    = false,
    presets      = false,
    today,
    timeZone,
    trigger = 'field',
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();
  const dateLocale = useDateLocale(() => localeProp);
  const locale = $derived(dateLocale());
  const id = uid('drp');
  let wrap = $state<HTMLElement | null>(null);
  let triggerEl = $state<HTMLElement | null>(null);
  const text = dateText(() => [value?.start, value?.end]);
  const range = $derived<DateRange>({ start: toDateValue(value?.start), end: toDateValue(value?.end) });
  const minValue = $derived(toDateValue(min));
  const maxValue = $derived(toDateValue(max));

  type Ends = { start: V | undefined; end: V | undefined };
  type Sent = Parameters<NonNullable<Props['onchange']>>[0];
  // What is sent is what was stored, not `value` read back: a binding may update later, or hand back a proxy.
  function store(next: DateRange) {
    const ends = { start: text.out(next.start), end: text.out(next.end) } as Ends;
    value = ends;
    return ends;
  }
  const report = (ends: Ends) => onchange?.(ends as unknown as Sent);

  const basePlaceholder = $derived(
    placeholder ?? defaultDate({ value: range.start, minValue, maxValue }),
  );

  /** Both ends are reported together, once complete (or cleared). */
  function commit(next: DateRange) {
    const ends = store(next);
    if (next.start) placeholder = next.start;
    if (next.start && next.end) report(ends);
    return ends;
  }

  const [startField, endFieldState] = rangeFields({
    shared: () => ({ locale, disabled, readonly, minValue, maxValue }),
    getRange: () => range,
    commit,
    report,
    getPlaceholder: () => basePlaceholder,
    getRoot: () => wrap,
  });

  const cal = new CalendarState(calendarOptions(
    () => ({ minValue, maxValue, disabled, readonly, locale, weekStartsOn, numberOfMonths, isDateDisabled, isDateUnavailable }),
    {
      mode: 'range',
      getRange: () => range,
      getPlaceholder: () => placeholder ?? range.start,
      setPlaceholder: (d) => (placeholder = d),
      commitRange: commit,
      onSelect: () => {
        if (closeOnRangeSelect) close(true);
      },
      getLabel: () => label ?? t().calendar.rangeLabel,
    },
  ));

  /** Both ends at once, reported like a cleared end is; focus moves to the calendar trigger. */
  function clear() {
    const empty: DateRange = { start: undefined, end: undefined };
    report(store(empty));
    triggerEl?.focus();
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) triggerEl?.focus();
  }

  /** A preset completes the range at once: one onchange, then closes like a picked end does. */
  function pickPreset(r: FullRange) {
    commit({ start: r.start, end: r.end });
    if (closeOnRangeSelect) close(true);
  }
</script>

{#if trigger === 'button'}
  <DateRangeButton
    {...rest}
    class={className}
    {id}
    {range}
    {label}
    {locale}
    {size}
    {disabled}
    {error}
    {description}
    {open}
    bind:el={triggerEl}
    onToggle={() => (open = !open)}
  />
{:else}
  <DateFieldShell
    {...rest}
    range
    {id}
    field={startField}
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
    triggerIcon={CalendarRange}
    triggerLabel={triggerLabel ?? t().calendar.openCalendar}
    bind:triggerEl
    onToggle={() => (open = !open)}
    onClear={clearable ? clear : undefined}
    clearLabel={t().calendar.clearDates}
    hasValue={!!(range.start || range.end)}
    bind:wrap
  >
    {#snippet segments()}
      <DateSegments
        field={startField}
        base="{id}-s"
        tag="div"
        role="presentation"
        labelId={label ? `${id}-label` : undefined}
        {disabled}
        {readonly}
        invalid={!!error}
      />
      <span class="ca-date__range-sep" aria-hidden="true">–</span>
      <DateSegments
        field={endFieldState}
        base="{id}-e"
        tag="div"
        role="presentation"
        labelId={label ? `${id}-label` : undefined}
        {disabled}
        {readonly}
        invalid={!!error}
      />
    {/snippet}
  </DateFieldShell>
{/if}

<PickerPopover
  {open}
  anchor={triggerEl}
  trigger={triggerEl}
  id="{id}-content"
  label={label ?? t().calendar.rangeLabel}
  onclose={() => close()}
  onopen={focusOwnDay}
>
  <RangePresets
    {presets}
    {today}
    {timeZone}
    {open}
    {range}
    {minValue}
    {maxValue}
    {locale}
    locked={disabled || readonly}
    onpick={pickPreset}
  />
  <CalendarFrame state={cal} {disabled} {readonly} range />
  {#if trigger === 'button' && clearable && !disabled && !readonly && (range.start || range.end)}
    <Button variant="ghost" tone="neutral" size="sm" onclick={clear}>{t().calendar.clearDates}</Button>
  {/if}
</PickerPopover>
