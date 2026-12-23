<script lang="ts">
  /** The shortcut ranges beside `DateRangePicker`'s calendar (internal, #1139). */
  import { getLocalTimeZone, toCalendarDate, today as todayIn, type DateValue } from '@internationalized/date';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { dateRangePicker } from '../../i18n/groups/dateRangePicker.js';
  import { announce } from '../../utils/announce.js';
  import { clampRange, DEFAULT_PRESETS, type FullRange, longDate, PRESET_RANGES, sameDay } from './date-utils.js';
  import type { DateRange, DateRangePreset, DateRangePresetId } from './types.js';
  import './date.css';
  const t = useMessages(dateRangePicker);

  interface Props {
    presets:    boolean | readonly (DateRangePresetId | DateRangePreset)[];
    today?:     DateValue;
    timeZone?:  string;
    open:       boolean;
    range:      DateRange;
    minValue?:  DateValue;
    maxValue?:  DateValue;
    locale:     string;
    locked:     boolean;
    onpick:     (range: FullRange) => void;
  }

  let { presets, today, timeZone, open, range, minValue, maxValue, locale, locked, onpick }: Props = $props();

  /** Presets with their label and clamped range, counted from today; recomputed on every open. */
  const items = $derived.by(() => {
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

  function pick(label: string, r: FullRange) {
    announce(`${label}: ${longDate(r.start, locale)} – ${longDate(r.end, locale)}`);
    onpick(r);
  }
</script>

{#if items.length}
  <div class="ca-date__presets" role="group" aria-label={t().dateRangePicker.presets}>
    {#each items as p, i (i)}
      <button
        type="button"
        class="ca-date__preset"
        aria-pressed={isCurrent(p.range)}
        disabled={locked || !p.range}
        onclick={() => p.range && pick(p.label, p.range)}
      >{p.label}</button>
    {/each}
  </div>
{/if}
