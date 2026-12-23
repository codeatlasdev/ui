<script lang="ts">
  /** `DateRangePicker trigger="button"` (internal): one small button that reads the range. */
  import type { HTMLAttributes } from 'svelte/elements';
  import { CalendarRange } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { calendar } from '../../i18n/groups/calendar.js';
  import { dateFormatter } from '../../utils/intl.js';
  import Button from '../Button/Button.svelte';
  import { toJsDate } from './date-utils.js';
  import type { DateRange } from './types.js';
  import './date.css';
  const t = useMessages(calendar);

  interface Props extends HTMLAttributes<HTMLDivElement> {
    id:           string;
    range:        DateRange;
    label?:       string;
    locale:       string;
    size:         'sm' | 'md';
    disabled:     boolean;
    error?:       string;
    description?: string;
    open:         boolean;
    /** The button, for the popover to anchor to and give the focus back. */
    el:           HTMLElement | null;
    onToggle:     () => void;
  }

  let {
    id, range, label, locale, size, disabled, error, description, open,
    el = $bindable(),
    onToggle,
    class: className = '',
    ...rest
  }: Props = $props();

  /** The range in the locale, or the label while there is none. */
  const summary = $derived.by(() => {
    const { start, end } = range;
    if (!start || !end) return label ?? t().calendar.rangeLabel;
    return dateFormatter(locale, { dateStyle: 'medium' }).formatRange(toJsDate(start), toJsDate(end));
  });
</script>

<div {...rest} class={['ca-date-button', className]}>
  <Button
    {@attach (node: HTMLElement) => void (el = node)}
    variant="outlined"
    tone="neutral"
    {size}
    {disabled}
    aria-label={range.start && range.end && label ? `${label}: ${summary}` : summary}
    aria-haspopup="dialog"
    aria-expanded={open}
    aria-controls={open ? `${id}-content` : undefined}
    aria-describedby={error ? `${id}-err` : description ? `${id}-hint` : undefined}
    onclick={onToggle}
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
