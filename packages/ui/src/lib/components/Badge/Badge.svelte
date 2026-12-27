<script lang="ts">
  import { safeColor } from '../../utils/safe-color.js';
  import './badge.css';
  import '../Button/label-icon.css';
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
    /** Translucent tinted background with tone-coloured text, instead of a solid fill: the pill and the anchored count. */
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

  // A badge there at load stays still: only a count drawn after mount pops.
  let showBadge = $derived(dot || count! > 0);
  let label = $derived(count! > max ? `${max}+` : String(count));
  // The count there at load stays still; every one drawn after it pops.
  // svelte-ignore state_referenced_locally
  let still = showBadge;
  const pop = (node: HTMLElement) => void (still ? (still = false) : (node.dataset.new = ''));
</script>

{#if tone}
  <span
    {...rest}
    class={['ca-badge ca-badge--inline', `ca-badge--${tone}`, `ca-badge--${size}`, className, {
      'ca-badge--subtle': subtle,
    }]}
    style={tone === 'custom' ? `--ca-badge-custom: ${safeColor(color, 'Badge')};${style ?? ''}` : style}
    data-tone={tone}
    data-skeleton={skeleton || undefined}
    aria-busy={skeleton || undefined}
    {@attach devContrast('Badge')}
  >
    {#if dot}<span class="ca-badge__dot" aria-hidden="true"></span>{/if}
    {#if children}<span class="ca-badge__label">{@render children()}</span>{/if}
  </span>
{:else}
<span {...rest} class={['ca-badge-wrapper', className]} {style}>
  {@render children?.()}
  {#if showBadge}
    <span
      class={['ca-badge', `ca-badge--${color ?? 'brand'}`, { 'ca-badge--subtle': subtle, 'ca-badge--count': !color, 'ca-badge--dot': dot }]}
      aria-label={dot ? t().badge.new : t().badge.notifications(count!)}
      role="status"
      data-ca-indicator
    >
      <!-- A new count is a new element, so it pops again and the change is seen. -->
      {#if !dot}{#key label}<span class="ca-badge__label" {@attach pop}>{label}</span>{/key}{/if}
    </span>
  {/if}
</span>
{/if}
