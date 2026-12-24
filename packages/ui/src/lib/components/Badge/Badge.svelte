<script lang="ts">
  import { safeColor } from '../../utils/safe-color.js';
  import './badge.css';
  import { devContrast } from '../../utils/dev-contrast.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { badge } from '../../i18n/groups/badge.js';
  import type { Snippet } from 'svelte';
  import type { CatTone } from '../../theme/cat-tones.js';
  import type { HTMLAttributes } from 'svelte/elements';
  const t = useMessages(badge);

  type Tone = 'brand' | 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'custom' | CatTone;

  /**
   * Other attributes (`data-testid`, `id`, `title`, `aria-*`, handlers) go to the pill `<span>`, or to the
   * wrapper `<span>` of an anchored badge (the corner indicator keeps its own `role="status"` and label).
   */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children' | 'color'> {
    count?: number;
    /** Anchored badge: counts above `max` show as `max+` (the label keeps the real count). Default 99. */
    max?: number;
    /** Anchored: a plain status dot on the corner. With `tone`: a leading dot inside the pill. */
    dot?: boolean;
    /**
     * Anchored badge colour. Unset, the theme's `components.badge.countTone` or `look` decides: brand, or neutral
     * with `look: "calm"` (a count is information, not an alarm). (`error` is the same hue as `tone="danger"`). Ignored when `tone` is set,
     * except with `tone="custom"`, where it is any CSS colour (`'#7c3aed'`, `'var(--ca-token-status-won)'`)
     * the pill derives its fill, label and subtle tint from.
     */
    color?: 'neutral' | 'brand' | 'success' | 'error' | 'warning' | (string & {});
    /**
     * Renders an inline pill (in text flow, children are its label) instead of a corner indicator:
     * `<Badge tone="danger" subtle dot>Overdue</Badge>`. `'custom'` colours the pill from `color`.
     * `cat-1` to `cat-8` colour a kind (a channel, a category), never a status: see `catTones`.
     */
    tone?: Tone;
    /** Pill only: translucent tinted background with tone-coloured text, instead of a solid fill. */
    subtle?: boolean;
    /** Pill only: `sm` is 20px high, `md` 24px. */
    size?: 'sm' | 'md';
    class?: string;
    /** Pill only (`tone`): loading placeholder that keeps the loaded box (pass the text you expect), hidden and busy (#1068). */
    skeleton?: boolean;
    children?: Snippet;
  }

  let {
    count,
    max = 99,
    dot = false,
    color,
    tone,
    subtle = false,
    size = 'sm',
    class: className = '',
    skeleton = false,
    children,
    style,
    ...rest
  }: Props = $props();

  let showBadge = $derived(dot || (count !== undefined && count > 0));
  let label = $derived(count !== undefined && count > max ? `${max}+` : String(count ?? ''));
</script>

{#if tone}
  <span
    {...rest}
    class={['ca-badge ca-badge--inline', `ca-badge--${tone}`, `ca-badge--${size}`, className, {
      'ca-badge--subtle': subtle,
    }]}
    style={tone === 'custom' ? `--ca-badge-custom: ${safeColor(color, 'Badge')};${style ?? ''}` : style}
    data-tone={tone}
    data-skeleton={skeleton ? '' : undefined}
    aria-busy={skeleton ? 'true' : undefined}
    {@attach devContrast('Badge')}
  >
    {#if dot}<span class="ca-badge__dot" aria-hidden="true"></span>{/if}
    {#if children}<span class="ca-badge__label">{@render children()}</span>{/if}
  </span>
{:else}
<span {...rest} class="ca-badge-wrapper {className}" {style}>
  {@render children?.()}
  {#if showBadge}
    <span
      class={['ca-badge', `ca-badge--${color ?? 'brand'}`, { 'ca-badge--count': !color, 'ca-badge--dot': dot }]}
      aria-label={dot ? t().badge.new : t().badge.notifications(count ?? 0)}
      role="status"
      data-ca-indicator
    >
      {#if !dot}<span class="ca-badge__label">{label}</span>{/if}
    </span>
  {/if}
</span>
{/if}
