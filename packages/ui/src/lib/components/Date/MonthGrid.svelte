<script lang="ts">
  /**
   * Internal: the year of months that MonthPicker and PeriodStepper open. Arrows move by month and row, PageUp and
   * PageDown by year, Home and End to January and December.
   */
  import { useMessages } from '../../i18n/state.svelte.js';
  import { monthPicker } from '../../i18n/groups/monthPicker.js';
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { CalendarDate, DateFormatter, endOfMonth, startOfMonth, type DateValue } from '@internationalized/date';
  import { todayDate } from './date-utils.js';
  import './date.css';
  const t = useMessages(monthPicker);

  interface Props {
    /** The selected month, its 1st. */
    current?: CalendarDate;
    /** Year shown while nothing is selected. */
    placeholder?: DateValue;
    minValue?: DateValue;
    maxValue?: DateValue;
    disabled?: boolean;
    locale: string;
    onpick: (month: CalendarDate) => void;
  }

  let { current, placeholder, minValue, maxValue, disabled = false, locale, onpick }: Props = $props();

  let root = $state<HTMLElement | null>(null);

  /** Year shown by the grid; moves with the year buttons without touching the value. */
  let shownYear = $state(0);
  const year = $derived(shownYear || (current ?? placeholder ?? todayDate()).year);
  const shortFmt = $derived(new DateFormatter(locale, { month: 'short', timeZone: 'UTC' }));
  const upFirst = (s: string) => s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
  const shortText = (d: CalendarDate) => upFirst(shortFmt.format(new Date(Date.UTC(d.year, d.month - 1, 1))));

  const months = $derived(Array.from({ length: 12 }, (_, i) => new CalendarDate(year, i + 1, 1)));
  const rows = $derived([months.slice(0, 3), months.slice(3, 6), months.slice(6, 9), months.slice(9, 12)]);

  const isDisabled = (m: CalendarDate) =>
    disabled ||
    (!!minValue && endOfMonth(m).compare(startOfMonth(minValue)) < 0) ||
    (!!maxValue && m.compare(maxValue) > 0);
  const isSelected = (m: CalendarDate) => !!current && current.compare(m) === 0;
  const isCurrent = (m: CalendarDate) => m.compare(startOfMonth(todayDate())) === 0;

  /** The month with the roving tab stop: the selected one, else the current one, else the first enabled one of the year. */
  const tabMonth = $derived(
    months.find((m) => isSelected(m) && !isDisabled(m)) ??
      months.find((m) => isCurrent(m) && !isDisabled(m)) ??
      months.find((m) => !isDisabled(m)),
  );

  const prevDisabled = $derived(!!minValue && endOfMonth(new CalendarDate(year - 1, 12, 1)).compare(startOfMonth(minValue)) < 0);
  const nextDisabled = $derived(!!maxValue && new CalendarDate(year + 1, 1, 1).compare(maxValue) > 0);

  function pick(m: CalendarDate) {
    if (!isDisabled(m)) onpick(m);
  }

  const monthEl = (m: CalendarDate) => root?.querySelector<HTMLElement>(`[data-ca-month][data-value="${m.toString()}"]`);

  function focusMonth(m: CalendarDate) {
    shownYear = m.year;
    // the grid re-renders for another year; the cell exists once that has flushed
    queueMicrotask(() => monthEl(m)?.focus({ preventScroll: true }));
  }

  /** Focus on the month the grid opens on. */
  export function focusStart() {
    shownYear = 0;
    queueMicrotask(() => {
      if (tabMonth) monthEl(tabMonth)?.focus({ preventScroll: true });
      else root?.closest<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true });
    });
  }

  function onkeydown(e: KeyboardEvent) {
    const target = e.target;
    if (!(target instanceof HTMLElement) || !target.hasAttribute('data-ca-month')) return;
    const m = months.find((x) => x.toString() === target.dataset.value);
    if (!m) return;
    let next: CalendarDate | undefined;
    switch (e.key) {
      case 'ArrowLeft': next = m.subtract({ months: 1 }); break;
      case 'ArrowRight': next = m.add({ months: 1 }); break;
      case 'ArrowUp': next = m.subtract({ months: 3 }); break;
      case 'ArrowDown': next = m.add({ months: 3 }); break;
      case 'Home': next = new CalendarDate(m.year, 1, 1); break;
      case 'End': next = new CalendarDate(m.year, 12, 1); break;
      case 'PageUp': next = m.subtract({ years: 1 }); break;
      case 'PageDown': next = m.add({ years: 1 }); break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        return pick(m);
      default:
        return;
    }
    e.preventDefault();
    if (!isDisabled(next)) focusMonth(next);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ca-cal" bind:this={root} {onkeydown}>
  <div class="ca-cal__header">
    <button
      type="button"
      class="ca-cal__nav"
      aria-label={t().monthPicker.previousYear}
      aria-disabled={prevDisabled}
      data-disabled={prevDisabled ? '' : undefined}
      disabled={prevDisabled}
      onclick={() => (shownYear = year - 1)}
    >
      <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
    </button>
    <div class="ca-cal__heading" aria-live="polite">{year}</div>
    <button
      type="button"
      class="ca-cal__nav"
      aria-label={t().monthPicker.nextYear}
      aria-disabled={nextDisabled}
      data-disabled={nextDisabled ? '' : undefined}
      disabled={nextDisabled}
      onclick={() => (shownYear = year + 1)}
    >
      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  </div>
  <table class="ca-mp__grid" role="grid" aria-label={String(year)}>
    <tbody>
      {#each rows as row, r (r)}
        <tr>
          {#each row as m (m.toString())}
            {@const off = isDisabled(m)}
            {@const selected = isSelected(m)}
            <td class="ca-mp__cell" role="gridcell" aria-selected={selected} aria-disabled={off}>
              <!-- Keyboard is handled by the grid (roving focus); the focused month is the one tab stop. -->
            <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events -->
              <div
                class="ca-mp__month"
                role="button"
                aria-disabled={off}
                tabindex={off ? undefined : tabMonth && m.compare(tabMonth) === 0 ? 0 : -1}
                data-ca-month=""
                data-value={m.toString()}
                data-selected={selected ? '' : undefined}
                data-current={isCurrent(m) ? '' : undefined}
                data-disabled={off ? '' : undefined}
                onmousedown={(e) => off && e.preventDefault()}
                onclick={() => pick(m)}
              >{shortText(m)}{' '}<span class="ca-sr-only">{m.year}</span></div>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
