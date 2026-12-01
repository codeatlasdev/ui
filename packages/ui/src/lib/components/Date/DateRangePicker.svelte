<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import { dateRangePicker } from '../../i18n/groups/dateRangePicker.js';
  import { CalendarRange } from '@lucide/svelte';
  import {
    getLocalTimeZone,
    toCalendarDate,
    today as todayIn,
    type DateValue,
  } from '@internationalized/date';
  import { announce } from '../../utils/announce.js';
  import { uid } from '../../utils/index.js';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import DateSegments from './DateSegments.svelte';
  import { fieldWidth, type FieldWidth } from '../../utils/field-width.js';
  import type { FieldVariant } from '../../theme/components.js';
  import DateFieldShell from './DateFieldShell.svelte';
  import {
    clampRange,
    DEFAULT_PRESETS,
    defaultDate,
    focusOwnDay,
    type FullRange,
    longDate,
    PRESET_RANGES,
    sameDay,
    type WeekStart,
  } from './date-utils.js';
  import { FieldState } from './field-state.svelte.js';
  import PickerPopover from './PickerPopover.svelte';
  import type { DateRange, DateRangePreset, DateRangePresetId } from './types.js';
  import './date.css';
  const t = useMessages(calendar, dateRangePicker);

  /** Other attributes go to the field's control: the segment group (the `<input>` of a native `DateField`); `class` goes to the wrapper. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'id' | 'onchange' | 'placeholder'> {
    label?:        string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
    hideLabel?:    boolean;
    /** `full` (default), `auto`, `fit` or a CSS length (`--ca-field-width`). */
    width?:        FieldWidth;
    description?:  string;
    error?:        string;
    disabled?:     boolean;
    required?:     boolean;
    readonly?:     boolean;
    /** Selected range. Bindable. */
    value?:        DateRange;
    /** Controls the visible month when empty. Bindable. */
    placeholder?:  DateValue;
    /** Popover open state. Bindable. */
    open?:         boolean;
    minValue?:     DateValue;
    maxValue?:     DateValue;
    locale?:       string;
    /** 0 = Sunday … 6 = Saturday. Default 1 (Monday). */
    weekStartsOn?: WeekStart;
    numberOfMonths?: number;
    isDateDisabled?:    (date: DateValue) => boolean;
    isDateUnavailable?: (date: DateValue) => boolean;
    closeOnRangeSelect?: boolean;
    size?:         'sm' | 'md';
    /** How the field is drawn: `outlined` (the style's own), `filled` or `underline`. Default follows the theme (`components.field.variant`). */
    variant?:         FieldVariant;
    /** aria-label of the calendar button. */
    triggerLabel?: string;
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
    onchange?:     (value: DateRange) => void;
    class?:        string;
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
    minValue,
    maxValue,
    locale       = 'pt-BR',
    weekStartsOn = 1,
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
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  const id = uid('drp');

  let wrap = $state<HTMLElement | null>(null);
  let triggerEl = $state<HTMLElement | null>(null);

  const basePlaceholder = $derived(
    placeholder ?? defaultDate({ value: value.start, minValue, maxValue }),
  );

  /** Both ends are reported together, once complete (or cleared). */
  function commit(next: DateRange) {
    value = next;
    if (next.start) placeholder = next.start;
    if (next.start && next.end) onchange?.(next);
  }

  function endField(which: 'start' | 'end') {
    return new FieldState({
      mode: 'date',
      getValue: () => value[which],
      setValue: (v) => {
        const d = v as DateValue | undefined;
        const next = { ...value, [which]: d };
        // typing an end before the start swaps them, like picking in the calendar does
        if (next.start && next.end && next.end.compare(next.start) < 0) {
          commit({ start: next.end, end: next.start });
        } else {
          commit(next);
        }
        if (!d) onchange?.(next);
      },
      getPlaceholder: () => basePlaceholder,
      getLocale: () => locale,
      getGranularity: () => 'day',
      getHourCycle: () => undefined,
      getDisabled: () => disabled,
      getReadonly: () => readonly,
      getMin: () => minValue,
      getMax: () => maxValue,
      getRoot: () => wrap,
      announce,
    });
  }

  const startField = endField('start');
  const endFieldState = endField('end');
  $effect(() => startField.sync(value.start));
  $effect(() => endFieldState.sync(value.end));

  const cal = new CalendarState({
    mode: 'range',
    getValue: () => undefined,
    getRange: () => value,
    getPlaceholder: () => placeholder ?? value.start,
    setPlaceholder: (d) => (placeholder = d),
    commitRange: commit,
    onSelect: () => {
      if (closeOnRangeSelect) close(true);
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
    getLabel: () => label ?? t().calendar.rangeLabel,
    announce,
  });

  /** Both ends at once, reported like a cleared end is; focus moves to the calendar trigger. */
  function clear() {
    const empty: DateRange = { start: undefined, end: undefined };
    value = empty;
    onchange?.(empty);
    triggerEl?.focus();
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) triggerEl?.focus();
  }

  /** Presets with their label and clamped range, counted from today; recomputed on every open. */
  const presetItems = $derived.by(() => {
    if (!presets) return [];
    open; // read so "today" is fresh each time the popover opens
    const ref = toCalendarDate(today ?? todayIn(timeZone ?? getLocalTimeZone()));
    const list: readonly (DateRangePresetId | DateRangePreset)[] =
      presets === true ? DEFAULT_PRESETS : presets;
    return list.map((p) =>
      typeof p === 'string'
        ? { label: t().dateRangePicker[p], range: clampRange(PRESET_RANGES[p](ref), minValue, maxValue) }
        : {
            label: p.label,
            range: clampRange(typeof p.range === 'function' ? p.range(ref) : p.range, minValue, maxValue),
          },
    );
  });

  const isCurrent = (r: FullRange | undefined) =>
    !!(r && value.start && value.end && sameDay(r.start, value.start) && sameDay(r.end, value.end));

  /** A preset completes the range at once: one onchange, then closes like a picked end does. */
  function pickPreset(label: string, r: FullRange) {
    commit({ start: r.start, end: r.end });
    announce(`${label}: ${longDate(r.start, locale)} – ${longDate(r.end, locale)}`);
    if (closeOnRangeSelect) close(true);
  }
</script>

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
  hasValue={!!(value.start || value.end)}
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

<PickerPopover
  {open}
  anchor={triggerEl}
  trigger={triggerEl}
  id="{id}-content"
  label={label ?? t().calendar.rangeLabel}
  onclose={() => close()}
  onopen={focusOwnDay}
>
  {#if presetItems.length}
    <div class="ca-date__presets" role="group" aria-label={t().dateRangePicker.presets}>
      {#each presetItems as p, i (i)}
        <button
          type="button"
          class="ca-date__preset"
          aria-pressed={isCurrent(p.range)}
          disabled={disabled || readonly || !p.range}
          onclick={() => p.range && pickPreset(p.label, p.range)}
        >{p.label}</button>
      {/each}
    </div>
  {/if}
  <CalendarFrame state={cal} {disabled} {readonly} range />
</PickerPopover>
