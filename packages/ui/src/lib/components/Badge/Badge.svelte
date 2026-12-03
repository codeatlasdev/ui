<script lang="ts">
  import { devContrast } from '../../utils/dev-contrast.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { badge } from '../../i18n/groups/badge.js';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  const t = useMessages(badge);

  type Tone = 'brand' | 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'custom';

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
     * Anchored badge colour (`error` is the same hue as `tone="danger"`). Ignored when `tone` is set,
     * except with `tone="custom"`, where it is any CSS colour (`'#7c3aed'`, `'var(--ca-token-status-won)'`)
     * the pill derives its fill, label and subtle tint from.
     */
    color?: 'brand' | 'success' | 'error' | 'warning' | (string & {});
    /**
     * Renders an inline pill (in text flow, children are its label) instead of a corner indicator:
     * `<Badge tone="danger" subtle dot>Overdue</Badge>`. `'custom'` colours the pill from `color`.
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
    color = 'brand',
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
    class="ca-badge ca-badge--inline ca-badge--{tone} ca-badge--{size} {className}"
    class:ca-badge--subtle={subtle}
    style={tone === 'custom' ? `--ca-badge-custom: ${color};${style ?? ''}` : style}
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
      class="ca-badge ca-badge--{color}"
      class:ca-badge--dot={dot}
      aria-label={dot ? t().badge.new : t().badge.notifications(count ?? 0)}
      role="status"
    >
      {#if !dot}{label}{/if}
    </span>
  {/if}
</span>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-badge-wrapper {
      position: relative;
      display: inline-flex;
    }

    .ca-badge {
      position: absolute;
      top: 0;
      right: 0;
      transform: translate(25%, -25%);
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--ca-radius-pill);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-bold);
      line-height: 1;
      padding: 0 var(--ca-space-1);
      min-width: calc(var(--ca-space-4) + var(--ca-space-0-5));
      height: calc(var(--ca-space-4) + var(--ca-space-0-5));
      border: var(--ca-border-width-strong) solid var(--ca-surface-base);
    }

    .ca-badge--dot {
      width: var(--ca-space-2);
      min-width: var(--ca-space-2);
      height: var(--ca-space-2);
      padding: 0;
      border-radius: 50%;
    }

    .ca-badge--brand {
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
    }

    .ca-badge--success {
      background: var(--ca-semantic-success-fill, var(--ca-semantic-success));
      color: var(--ca-semantic-success-contrast);
    }

    .ca-badge--error {
      background: var(--ca-semantic-error-fill);
      color: var(--ca-semantic-error-contrast);
    }

    .ca-badge--warning {
      background: var(--ca-semantic-warning-fill, var(--ca-semantic-warning));
      color: var(--ca-semantic-warning-contrast);
    }

    /* The pill's text is a bare text node, out of reach of `[data-skeleton] > *` (#1068). */
    .ca-badge--inline[data-skeleton] { color: transparent; }

    /* Inline pill: in flow, label from children. Tone sets --ca-badge-tone (the text/dot colour in
       the subtle form, the fill in the solid one); `danger` is the error semantic. */
    .ca-badge--inline {
      position: static;
      transform: none;
      display: inline-flex;
      gap: var(--ca-space-1-5);
      width: auto;
      max-width: 100%;
      vertical-align: middle;
      /* One line when it fits. Too long for its cell, or under a larger text size or the spacing of WCAG 1.4.12, the
         label wraps and the pill grows: it never overflows its box (#1657). */
      overflow-wrap: anywhere;
      text-align: center;
      line-height: var(--ca-line-height-snug);
      padding: calc(var(--ca-space-0-5) / 2) var(--ca-space-2-5);
      min-height: var(--ca-badge-h, calc(var(--ca-space-5) + var(--ca-space-0-5)));
      min-width: 0;
      border: var(--ca-badge-border, none);
      font-weight: var(--ca-badge-weight, var(--ca-font-weight-medium));
      font-size: var(--ca-badge-font-size, var(--ca-font-size-caption));
    }
    .ca-badge--inline.ca-badge--md {
      min-height: var(--ca-badge-h, calc(var(--ca-space-6)));
      font-size: var(--ca-badge-font-size, var(--ca-font-size-body2));
    }
    .ca-badge--inline.ca-badge--brand { --ca-badge-tone: var(--ca-brand-text); --ca-badge-muted: color-mix(in oklab, var(--ca-badge-tone) 14%, transparent); --ca-badge-fg: color-mix(in oklab, var(--ca-badge-tone) 65%, var(--ca-text-primary)); --ca-badge-fill: var(--ca-brand-fill); --ca-badge-on: var(--ca-brand-contrast); }
    .ca-badge--inline.ca-badge--success { --ca-badge-tone: var(--ca-semantic-success); --ca-badge-muted: var(--ca-semantic-success-muted, color-mix(in oklab, var(--ca-semantic-success) 14%, transparent)); --ca-badge-fg: var(--ca-semantic-success-fg, color-mix(in oklab, var(--ca-semantic-success) 65%, var(--ca-text-primary))); --ca-badge-fill: var(--ca-semantic-success-fill, var(--ca-semantic-success)); --ca-badge-on: var(--ca-semantic-success-contrast); }
    .ca-badge--inline.ca-badge--danger { --ca-badge-tone: var(--ca-semantic-error); --ca-badge-muted: var(--ca-semantic-error-muted, color-mix(in oklab, var(--ca-semantic-error) 14%, transparent)); --ca-badge-fg: var(--ca-semantic-error-fg, color-mix(in oklab, var(--ca-semantic-error) 65%, var(--ca-text-primary))); --ca-badge-fill: var(--ca-semantic-error-fill); --ca-badge-on: var(--ca-semantic-error-contrast); }
    .ca-badge--inline.ca-badge--warning { --ca-badge-tone: var(--ca-semantic-warning); --ca-badge-muted: var(--ca-semantic-warning-muted, color-mix(in oklab, var(--ca-semantic-warning) 14%, transparent)); --ca-badge-fg: var(--ca-semantic-warning-fg, color-mix(in oklab, var(--ca-semantic-warning) 65%, var(--ca-text-primary))); --ca-badge-fill: var(--ca-semantic-warning-fill, var(--ca-semantic-warning)); --ca-badge-on: var(--ca-semantic-warning-contrast); }
    .ca-badge--inline.ca-badge--info { --ca-badge-tone: var(--ca-semantic-info); --ca-badge-muted: var(--ca-semantic-info-muted, color-mix(in oklab, var(--ca-semantic-info) 14%, transparent)); --ca-badge-fg: var(--ca-semantic-info-fg, color-mix(in oklab, var(--ca-semantic-info) 65%, var(--ca-text-primary))); --ca-badge-fill: var(--ca-semantic-info-fill, var(--ca-semantic-info)); --ca-badge-on: var(--ca-semantic-info-contrast); }
    .ca-badge--inline.ca-badge--neutral { --ca-badge-tone: var(--ca-text-secondary); --ca-badge-muted: var(--ca-semantic-neutral-muted, var(--ca-action-hover)); --ca-badge-fg: var(--ca-semantic-neutral-fg, color-mix(in oklab, var(--ca-text-secondary) 65%, var(--ca-text-primary))); --ca-badge-fill: var(--ca-text-secondary); --ca-badge-on: var(--ca-surface-base); }
    /* Custom: every colour derives from one input, --ca-badge-custom (the `color` prop). The solid label is
       black or white by the colour's OKLab lightness; the subtle pair matches the semantic tones. */
    .ca-badge--inline.ca-badge--custom {
      --ca-badge-tone: var(--ca-badge-custom);
      --ca-badge-muted: color-mix(in oklab, var(--ca-badge-custom) 14%, transparent);
      --ca-badge-fg: color-mix(in oklab, var(--ca-badge-custom) 35%, var(--ca-text-primary));
      --ca-badge-fill: var(--ca-badge-custom);
      --ca-badge-on: oklch(from var(--ca-badge-custom) clamp(0, (0.58 - l) * 1000, 1) 0 0);
    }
    .ca-badge--inline {
      background: var(--ca-badge-fill);
      color: var(--ca-badge-on);
    }
    .ca-badge--inline.ca-badge--subtle {
      /* Per tone: --ca-semantic-<tone>-muted / -fg when a theme sets the pair, else the hue at 14% and
         the hue pulled toward the primary text colour so it clears 4.5:1 on its own tint in light and
         dark (the raw semantic hue does not for error and warning); the dot keeps the hue. */
      background: var(--ca-badge-muted);
      color: var(--ca-badge-fg);
    }
    .ca-badge--subtle .ca-badge__dot {
      background: var(--ca-badge-tone);
    }
    .ca-badge__dot {
      flex: none;
      width: var(--ca-space-1-5);
      height: var(--ca-space-1-5);
      border-radius: 50%;
      background: currentcolor;
    }
}
</style>
