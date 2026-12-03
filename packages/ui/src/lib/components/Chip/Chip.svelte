<script lang="ts">
  import { devContrast } from '../../utils/dev-contrast.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { chip } from '../../i18n/groups/chip.js';
  import type { IconComponent as IconType } from '../../types.js';
  import { X } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  const t = useMessages(chip);

  /** Other attributes go to the chip `<span>`. `role`, `tabindex` and `aria-pressed` follow `onclick` and stay owned. */
  interface Props
    extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children' | 'onclick' | 'role' | 'tabindex' | 'aria-pressed'> {
    label: string;
    icon?: IconType;
    deletable?: boolean;
    ondelete?: () => void;
    selected?: boolean;
    onclick?: () => void;
    variant?: 'default' | 'success' | 'error' | 'warning' | 'info' | 'brand';
    size?: 'sm' | 'md';
    class?: string;
    /** Loading placeholder: the chip keeps its loaded box (pass the label you expect), hidden, busy and inert (#1068). */
    skeleton?: boolean;
  }

  let {
    label,
    icon: IconComponent,
    deletable = false,
    ondelete,
    selected = false,
    onclick,
    variant = 'default',
    size = 'md',
    class: className = '',
    skeleton = false,
    ...rest
  }: Props = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<span
  {...rest}
  class="ca-chip {className}"
  {@attach devContrast('Chip')}
  data-ca-blur="thin"
  class:ca-chip--selected={selected}
  class:ca-chip--interactive={!!onclick}
  class:ca-chip--success={variant === 'success'}
  class:ca-chip--error={variant === 'error'}
  class:ca-chip--warning={variant === 'warning'}
  class:ca-chip--info={variant === 'info'}
  class:ca-chip--brand={variant === 'brand'}
  class:ca-chip--sm={size === 'sm'}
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
  {#if IconComponent}
    <span class="ca-chip__icon" aria-hidden="true">
      <IconComponent size={14} stroke-width={1.75} />
    </span>
  {/if}
  <span class="ca-chip__label">{label}</span>
  {#if deletable}
    <button
      class="ca-chip__delete"
      type="button"
      aria-label={t().chip.remove(label)}
      onclick={(e) => { e.stopPropagation(); ondelete?.(); }}
    >
      <X size={12} stroke-width={2} />
    </button>
  {/if}
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-chip {
      --ca-chip-shade: oklch(0 0 0);
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1);
      min-height: var(--ca-space-7);
      border-radius: var(--ca-radius-chip);
      padding: calc(var(--ca-space-0-5) / 2) var(--ca-space-3);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-secondary);
      background: var(--ca-chip-bg);
      border: var(--ca-border-width) solid var(--ca-chip-border-color);
      box-shadow: var(--ca-chip-shadow);
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard);
      user-select: none;
      /* One line when it fits. In a cell narrower than the label, or under a larger text size or the spacing of
         WCAG 1.4.12, the label wraps and the chip grows: it never cuts its text (#1232, #1340, #1619). */
      max-width: 100%;
      min-width: 0;
    }

    .ca-chip--interactive {
      cursor: pointer;
    }

    /* Invisible hit area without growing the chip: 24px on a fine pointer (WCAG 2.5.8; a sm chip is
       drawn 20px, #1056), 44px on touch. */
    .ca-chip--interactive.ca-chip--sm { position: relative; }
    .ca-chip--interactive.ca-chip--sm::after {
      content: "";
      position: absolute;
      top: 50%;
      left: 50%;
      width: max(100%, var(--ca-space-6));
      height: max(100%, var(--ca-space-6));
      translate: -50% -50%;
    }
    @media (pointer: coarse) {
      .ca-chip--interactive { position: relative; }
      .ca-chip--interactive::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
        translate: -50% -50%;
      }
    }

    .ca-chip--interactive:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }

    .ca-chip--selected {
      background: color-mix(in oklab, var(--ca-brand-main) 15%, var(--ca-glass-tint));
      border-color: color-mix(in oklab, var(--ca-brand-main) 40%, transparent);
      color: var(--ca-brand-text);
    }

    .ca-chip__icon {
      display: flex;
      align-items: center;
      margin-left: calc(-1 * var(--ca-space-1));
    }

    .ca-chip__label {
      line-height: var(--ca-line-height-snug);
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .ca-chip__delete {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-space-4);
      height: var(--ca-space-4);
      border-radius: 50%;
      border: none;
      background: transparent;
      cursor: pointer;
      color: inherit;
      opacity: 0.7;
      margin-right: calc(-1 * var(--ca-space-1-5));
      padding: 0;
      transition: opacity var(--ca-duration-fast) var(--ca-ease-standard),
                  background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    /* The circle stays 16px; its hit area is 24px (WCAG 2.5.8) and the touch target under a coarse pointer (#1086). */
    /* Above the chip's own hit area (`::after`), so a press on the X removes instead of selecting. */
    .ca-chip__delete { position: relative; z-index: 1; }
    .ca-chip__delete::after {
      content: "";
      position: absolute;
      top: 50%;
      left: 50%;
      width: max(100%, var(--ca-space-6));
      height: max(100%, var(--ca-space-6));
      translate: -50% -50%;
    }
    @media (pointer: coarse) {
      .ca-chip__delete::after {
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
      }
    }

    .ca-chip__delete:hover {
      opacity: 1;
      background: var(--ca-action-hover);
    }

    .ca-chip__delete { --ca-focus-offset: var(--ca-border-width); }

    /* Variant colours */
    .ca-chip--success { background: var(--ca-semantic-success-muted, color-mix(in oklab, var(--ca-semantic-success) 14%, transparent)); color: var(--ca-semantic-success-fg, color-mix(in oklab, var(--ca-semantic-success) 65%, var(--ca-chip-shade))); border-color: color-mix(in oklab, var(--ca-semantic-success) 30%, transparent); }
    .ca-chip--error   { background: var(--ca-semantic-error-muted, color-mix(in oklab, var(--ca-semantic-error)   14%, transparent)); color: var(--ca-semantic-error-fg, color-mix(in oklab, var(--ca-semantic-error)   65%, var(--ca-chip-shade))); border-color: color-mix(in oklab, var(--ca-semantic-error)   30%, transparent); }
    .ca-chip--warning { background: var(--ca-semantic-warning-muted, color-mix(in oklab, var(--ca-semantic-warning) 14%, transparent)); color: var(--ca-semantic-warning-fg, color-mix(in oklab, var(--ca-semantic-warning) 65%, var(--ca-chip-shade))); border-color: color-mix(in oklab, var(--ca-semantic-warning) 30%, transparent); }
    .ca-chip--info    { background: var(--ca-semantic-info-muted, color-mix(in oklab, var(--ca-semantic-info)    14%, transparent)); color: var(--ca-semantic-info-fg, color-mix(in oklab, var(--ca-semantic-info)    65%, var(--ca-chip-shade))); border-color: color-mix(in oklab, var(--ca-semantic-info)    30%, transparent); }
    .ca-chip--brand   { background: color-mix(in oklab, var(--ca-brand-main) 14%, transparent); color: var(--ca-brand-text);  border-color: color-mix(in oklab, var(--ca-brand-main) 30%, transparent); }

    /* Dark mode variants: raise L for legibility */
    :global(.dark) .ca-chip--success,
    :global([data-theme-scope='dark']) .ca-chip--success { color: var(--ca-semantic-success-fg, var(--ca-semantic-success)); border-color: color-mix(in oklab, var(--ca-semantic-success) 35%, transparent); }
    :global(.dark) .ca-chip--error,
    :global([data-theme-scope='dark']) .ca-chip--error { color: var(--ca-semantic-error-fg, var(--ca-semantic-error)); border-color: color-mix(in oklab, var(--ca-semantic-error)   35%, transparent); }
    :global(.dark) .ca-chip--warning,
    :global([data-theme-scope='dark']) .ca-chip--warning { color: var(--ca-semantic-warning-fg, var(--ca-semantic-warning)); border-color: color-mix(in oklab, var(--ca-semantic-warning) 35%, transparent); }
    :global(.dark) .ca-chip--info,
    :global([data-theme-scope='dark']) .ca-chip--info { color: var(--ca-semantic-info-fg, var(--ca-semantic-info)); border-color: color-mix(in oklab, var(--ca-semantic-info)    35%, transparent); }

    /* A light island inside a dark page: back to the light-mode text of the variants above. */
    :global([data-theme-scope='light']) .ca-chip--success { color: var(--ca-semantic-success-fg, color-mix(in oklab, var(--ca-semantic-success) 65%, var(--ca-chip-shade))); }
    :global([data-theme-scope='light']) .ca-chip--error   { color: var(--ca-semantic-error-fg, color-mix(in oklab, var(--ca-semantic-error)   65%, var(--ca-chip-shade))); }
    :global([data-theme-scope='light']) .ca-chip--warning { color: var(--ca-semantic-warning-fg, color-mix(in oklab, var(--ca-semantic-warning) 65%, var(--ca-chip-shade))); }
    :global([data-theme-scope='light']) .ca-chip--info    { color: var(--ca-semantic-info-fg, color-mix(in oklab, var(--ca-semantic-info)    65%, var(--ca-chip-shade))); }

    /* Size */
    .ca-chip--sm { font-size: var(--ca-font-size-micro); min-height: var(--ca-space-5); padding: calc(var(--ca-space-0-5) / 2) var(--ca-space-2); }
}
</style>
