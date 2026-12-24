<script lang="ts">
  import './chip.css';
  import { devContrast } from '../../utils/dev-contrast.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { chip } from '../../i18n/groups/chip.js';
  import type { IconSource } from '../../types.js';
  import IconSlot from '../IconSlot.svelte';
  import { X } from '@lucide/svelte';
  import { useLocale } from '../../i18n/state.svelte.js';
  import { formatNumber } from '../../utils/format.js';
  import { safeColor } from '../../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  const t = useMessages(chip);

  /** Other attributes go to the chip `<span>`. `role`, `tabindex` and `aria-pressed` follow `onclick` and stay owned. */
  interface Props
    extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children' | 'onclick' | 'role' | 'tabindex' | 'aria-pressed'> {
    label: string;
    icon?: IconSource;
    deletable?: boolean;
    ondelete?: () => void;
    selected?: boolean;
    onclick?: () => void;
    variant?: 'default' | 'success' | 'error' | 'warning' | 'info' | 'brand' | 'custom';
    /** With `variant="custom"`: any CSS colour (a tag the user picked). Fill and text derive from it, as on `Badge`. */
    color?: string;
    /** How many, after the label, muted and part of the name. `0` shows. */
    count?: number;
    /** A short muted note after the label (`2 days`). */
    hint?: string;
    /** `lg` is drawn at the touch target (44px) on any pointer, with body text. */
    size?: 'sm' | 'md' | 'lg';
    class?: string;
    /** Loading placeholder: the chip keeps its loaded box (pass the label you expect), hidden, busy and inert (#1068). */
    skeleton?: boolean;
  }

  let {
    label,
    icon,
    deletable = false,
    ondelete,
    selected = false,
    onclick,
    variant = 'default',
    size = 'md',
    class: className = '',
    skeleton = false,
    color,
    count,
    hint,
    style,
    ...rest
  }: Props = $props();
  const locale = useLocale();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<span
  {...rest}
  style={variant === 'custom' ? `--ca-chip-custom: ${safeColor(color, 'Chip') ?? 'currentColor'};${style ?? ''}` : style}
  class={['ca-chip', className, {
    'ca-chip--selected': selected, 'ca-chip--interactive': !!onclick, 'ca-hit': !!onclick,
    'ca-chip--success': variant === 'success', 'ca-chip--error': variant === 'error',
    'ca-chip--warning': variant === 'warning', 'ca-chip--info': variant === 'info',
    'ca-chip--brand': variant === 'brand', 'ca-chip--custom': variant === 'custom', 'ca-chip--sm': size === 'sm', 'ca-chip--lg': size === 'lg',
  }]}
  {@attach devContrast('Chip')}
  data-ca-blur="thin"
  role={onclick ? 'button' : undefined}
  tabindex={onclick ? 0 : undefined}
  data-ca-edge={onclick ? '' : undefined}
  aria-pressed={onclick ? selected : undefined}
  onclick={onclick}
  data-skeleton={skeleton ? '' : undefined}
  aria-busy={skeleton ? 'true' : undefined}
  inert={skeleton || undefined}
  onkeydown={(e) => { rest.onkeydown?.(e); if (onclick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onclick(); } }}
>
  {#if icon}
    <span class="ca-chip__icon" aria-hidden="true"><IconSlot {icon} size={size === 'lg' ? 16 : 14} stroke-width={1.75} /></span>
  {/if}
  <span class="ca-chip__label">{label}</span>
  {#if hint}<span class="ca-chip__hint">{hint}</span>{/if}
  {#if count !== undefined}<span class="ca-chip__count">{formatNumber(count, locale())}</span>{/if}
  {#if deletable}
    <button
      class="ca-chip__delete ca-hit"
      type="button"
      aria-label={t().chip.remove(label)}
      onclick={(e) => { e.stopPropagation(); ondelete?.(); }}
    >
      <X size={12} stroke-width={2} />
    </button>
  {/if}
</span>
