<script lang="ts" generics="V extends DateInput = DateValue">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import { dateRangePicker } from '../../i18n/groups/dateRangePicker.js';
  import { CalendarRange } from '@lucide/svelte';
  import Button from '../Button/Button.svelte';
  import {
    getLocalTimeZone,
    toCalendarDate,
    today as todayIn,
    type DateValue,
  } from '@internationalized/date';
  import { announce } from '../../utils/announce.js';
  import { dateFormatter } from '../../utils/intl.js';
  import { uid } from '../../utils/index.js';
  import CalendarFrame from './CalendarFrame.svelte';
  import { CalendarState } from './calendar-state.svelte.js';
  import { calendarOptions } from './calendar-options.js';
  import { dateText, toDateValue, type DateInput, type DateOutput } from './date-text.svelte.js';
  import DateSegments from './DateSegments.svelte';
  import { fieldWidth } from '../../utils/field-width.js';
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
    toJsDate,
  } from './date-utils.js';
  import { fieldOptions } from './field-options.js';
  import { FieldState } from './field-state.svelte.js';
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
    trigger = 'field',
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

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

  function endField(which: 'start' | 'end') {
    return new FieldState(fieldOptions(() => ({ locale, disabled, readonly, minValue, maxValue }), {
      mode: 'date',
      getValue: () => range[which],
      setValue: (v) => {
        const d = v as DateValue | undefined;
        const next = { ...range, [which]: d };
        // typing an end before the start swaps them, like picking in the calendar does
        const swap = next.start && next.end && next.end.compare(next.start) < 0;
        const ends = commit(swap ? { start: next.end, end: next.start } : next);
        if (!d) report(ends);
      },
      getPlaceholder: () => basePlaceholder,
      getRoot: () => wrap,
    }));
  }

  const startField = endField('start');
  const endFieldState = endField('end');
  $effect(() => startField.sync(range.start));
  $effect(() => endFieldState.sync(range.end));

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

  /** What the button reads: the range in the locale, or the label while there is none. */
  const summary = $derived.by(() => {
    const { start, end } = range;
    if (!start || !end) return label ?? t().calendar.rangeLabel;
    return dateFormatter(locale, { dateStyle: 'medium' }).formatRange(toJsDate(start), toJsDate(end));
  });
  const buttonName = $derived(range.start && range.end && label ? `${label}: ${summary}` : summary);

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
    !!(r && range.start && range.end && sameDay(r.start, range.start) && sameDay(r.end, range.end));

  /** A preset completes the range at once: one onchange, then closes like a picked end does. */
  function pickPreset(label: string, r: FullRange) {
    commit({ start: r.start, end: r.end });
    announce(`${label}: ${longDate(r.start, locale)} – ${longDate(r.end, locale)}`);
    if (closeOnRangeSelect) close(true);
  }
</script>

{#if trigger === 'button'}
  <div {...rest} class={['ca-date-button', className]}>
    <Button
      {@attach (el: HTMLElement) => void (triggerEl = el)}
      variant="outlined"
      tone="neutral"
      {size}
      {disabled}
      aria-label={buttonName}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? `${id}-content` : undefined}
      aria-describedby={error ? `${id}-err` : description ? `${id}-hint` : undefined}
      onclick={() => (open = !open)}
    >
      {#snippet leading()}<CalendarRange size={16} />{/snippet}
      {summary}
    </Button>
    {#if error}
      <p id="{id}-err" class="ca-date__hint ca-date__hint--error" role="alert">{error}</p>
    {:else if description}
      <p id="{id}-hint" class="ca-date__hint">{description}</p>
    {/if}
  </div>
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
  {#if trigger === 'button' && clearable && !disabled && !readonly && (range.start || range.end)}
    <Button variant="ghost" tone="neutral" size="sm" onclick={clear}>{t().calendar.clearDates}</Button>
  {/if}
</PickerPopover>
