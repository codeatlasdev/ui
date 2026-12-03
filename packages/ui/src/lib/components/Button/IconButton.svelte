<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import Spinner from '../Spinner/Spinner.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { button } from '../../i18n/groups/button.js';
  import { announce } from '../../utils/announce.js';
  import { devWarn } from '../../utils/dev-warn.js';
  const t = useMessages(button);

  import { textVariantWarning, type ButtonVariant } from './variants.js';

  type Size = 'sm' | 'md' | 'lg';
  type Tone = 'brand' | 'neutral' | 'danger';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'onclick' | 'aria-label'> {
    /** `glass` (default), `filled`, `outlined` or `ghost` (no background, like Button's). `text` is a deprecated alias of `ghost` (#1233). */
    variant?: ButtonVariant | 'text';
    /** `'neutral'` draws `outlined` without brand colour (neutral border and icon). `ghost` is always neutral. */
    tone?: Tone;
    size?: Size;
    disabled?: boolean;
    /** Replaces the icon with a spinner, sets `aria-busy` and blocks interaction. */
    loading?: boolean;
    'aria-label': string;
    /** Renders an `<a>` with the icon button look, for icon-only links (`tel:`, a maps app, an external page). */
    href?: string;
    /** Anchor target, used with `href`. `"_blank"` adds `noopener noreferrer` to any `rel` you pass. */
    target?: string;
    /** Anchor `rel`, used with `href`. */
    rel?: string;
    class?: string;
    children?: Snippet;
    onclick?: (e: MouseEvent) => void;
  }

  let {
    variant = 'glass',
    tone = 'brand',
    size = 'md',
    disabled = false,
    loading = false,
    'aria-label': ariaLabel,
    href,
    target,
    rel: relProp,
    class: className = '',
    children,
    onclick,
    ...rest
  }: Props = $props();

  // Typed as required, but JS callers, spreads and MDX bypass the type: an icon-only button needs a name.
  $effect(() => {
    if (!ariaLabel?.trim() && !rest['aria-labelledby'])
      devWarn('icon-button-label', '<IconButton> has no accessible name. Pass aria-label (or aria-labelledby).');
  });

  // `ghost` is the background-less variant on Button and IconButton; `text` is its deprecated alias (#1233).
  // The rendered class stays `ca-icon-btn--text` (public CSS contract) and gains `ca-icon-btn--ghost`.
  const look = $derived(variant === 'text' ? 'ghost' : variant);
  const kind = $derived(look === 'ghost' ? 'text' : look);
  $effect(() => {
    if (variant === 'text') devWarn('icon-button-variant-text', textVariantWarning('IconButton'));
  });

  const isDisabled = $derived(disabled || loading);
  const rel = $derived(
    target === '_blank' ? [...new Set([...(relProp ?? '').split(/\s+/).filter(Boolean), 'noopener', 'noreferrer'])].join(' ') : relProp
  );

  // Tell assistive tech when the busy state ends (aria-busy alone is not announced on change).
  let wasLoading = false;
  $effect(() => {
    if (wasLoading && !loading) announce(t().button.loaded);
    wasLoading = loading;
  });
  const spinnerSize = $derived(size === 'lg' ? 22 : size === 'md' ? 18 : 16);
</script>

{#if href}
  <a
    {...rest}
    {href}
    {target}
    {rel}
    aria-label={ariaLabel}
    class="ca-icon-btn ca-icon-btn--{kind} ca-icon-btn--{size} {className}"
    data-ca-edge={look === 'outlined' || undefined}
    class:ca-icon-btn--ghost={look === 'ghost'}
    class:ca-icon-btn--neutral={tone === 'neutral' && look === 'outlined'}
    class:ca-icon-btn--danger={tone === 'danger' && (look === 'outlined' || look === 'ghost')}
    class:ca-icon-btn--loading={loading}
    aria-disabled={isDisabled || undefined}
    aria-busy={loading || undefined}
    tabindex={isDisabled ? -1 : undefined}
    onclick={isDisabled ? (e) => e.preventDefault() : onclick}
  >
    {#if loading}
      <Spinner size={spinnerSize} />
    {:else}
      {@render children?.()}
    {/if}
  </a>
{:else}
  <button
    {...rest}
    type="button"
    disabled={isDisabled}
    aria-label={ariaLabel}
    class="ca-icon-btn ca-icon-btn--{kind} ca-icon-btn--{size} {className}"
    data-ca-edge={look === 'outlined' || undefined}
    class:ca-icon-btn--ghost={look === 'ghost'}
    class:ca-icon-btn--neutral={tone === 'neutral' && look === 'outlined'}
    class:ca-icon-btn--danger={tone === 'danger' && (look === 'outlined' || look === 'ghost')}
    class:ca-icon-btn--loading={loading}
    aria-disabled={isDisabled}
    aria-busy={loading || undefined}
    {onclick}
  >
    {#if loading}
      <Spinner size={spinnerSize} />
    {:else}
      {@render children?.()}
    {/if}
  </button>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--ca-radius-control);
      border: none;
      cursor: pointer;
      flex-shrink: 0;
      font-weight: var(--ca-icon-btn-font-weight, inherit);
      letter-spacing: var(--ca-icon-btn-letter-spacing, inherit);
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard),
        box-shadow var(--ca-paint-fast) var(--ca-ease-standard);
    }


    .ca-icon-btn:disabled,
    .ca-icon-btn[aria-disabled='true'] {
      cursor: not-allowed;
      pointer-events: none;
    }

    /* Disabled from tokens, never opacity (the icon keeps a defined contrast). Loading is busy, not
       unavailable: it keeps its enabled look. Declared after the variants at the end of the block. */
    .ca-icon-btn--loading:disabled,
    .ca-icon-btn--loading[aria-disabled='true'] {
      cursor: progress;
    }
    .ca-icon-btn--loading :global(.ca-spinner__track) {
      stroke: color-mix(in oklab, currentColor 25%, transparent);
    }
    .ca-icon-btn--loading :global(.ca-spinner__arc) {
      stroke: currentColor;
    }

    /* Sizes: --ca-icon-btn-size-<size> sets width and height; unset, the 4.5.0 space steps. */
    .ca-icon-btn--sm { width: var(--ca-icon-btn-size-sm, var(--ca-space-8)); height: var(--ca-icon-btn-size-sm, var(--ca-space-8)); }
    .ca-icon-btn--md { width: var(--ca-icon-btn-size-md, var(--ca-space-10)); height: var(--ca-icon-btn-size-md, var(--ca-space-10)); }
    .ca-icon-btn--lg { width: var(--ca-icon-btn-size-lg, var(--ca-space-12)); height: var(--ca-icon-btn-size-lg, var(--ca-space-12)); }

    /* Touch: 44px floor; --ca-icon-btn-touch-size is the explicit opt-out. */
    @media (pointer: coarse) {
      .ca-icon-btn {
        min-width: var(--ca-icon-btn-touch-size, var(--ca-touch-target));
        min-height: var(--ca-icon-btn-touch-size, var(--ca-touch-target));
      }
    }

    /* Glass */
    .ca-icon-btn--glass {
      background: var(--ca-glass-tint);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      color: var(--ca-text-primary);
      box-shadow: var(--ca-glass-shadow);
    }
    .ca-icon-btn--glass:hover:not(:disabled) {
      background: var(--ca-glass-tint-thick);
    }

    /* Filled */
    .ca-icon-btn--filled {
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
    }
    .ca-icon-btn--filled:hover:not(:disabled) {
      background: var(--ca-brand-fill-hover);
    }

    /* Outlined */
    .ca-icon-btn--outlined {
      background: transparent;
      border: var(--ca-border-width) solid var(--ca-edge-border, var(--ca-brand-main));
      color: var(--ca-brand-text);
    }
    .ca-icon-btn--outlined:hover:not(:disabled) {
      background: color-mix(in oklab, var(--ca-brand-main) 8%, transparent);
    }
    /* Neutral tone: border, icon and fills from neutral tokens, never --ca-brand-*. */
    .ca-icon-btn--neutral.ca-icon-btn--outlined {
      border-color: var(--ca-edge-border, var(--ca-outline-control));
      color: var(--ca-text-primary);
    }
    .ca-icon-btn--neutral:hover:not(:disabled) {
      background: var(--ca-action-hover);
    }
    .ca-icon-btn--neutral:active:not(:disabled) {
      background: var(--ca-action-selected);
    }

    /* Danger tone (outlined, ghost): error border and icon, tints capped at 10% (#700). */
    .ca-icon-btn--danger.ca-icon-btn--outlined {
      border-color: var(--ca-edge-border, var(--ca-semantic-error));
    }
    .ca-icon-btn--danger {
      color: var(--ca-semantic-error);
    }
    .ca-icon-btn--danger:hover:not(:disabled) {
      background: color-mix(in oklab, var(--ca-semantic-error) 6%, transparent);
    }
    .ca-icon-btn--danger:active:not(:disabled) {
      background: color-mix(in oklab, var(--ca-semantic-error) 10%, transparent);
    }

    /* Ghost (`variant="ghost"`, or the deprecated `"text"`): both render `.ca-icon-btn--text` */
    .ca-icon-btn--text {
      background: transparent;
      color: var(--ca-text-secondary);
    }
    .ca-icon-btn--text:hover:not(:disabled) {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }

    /* Disabled look (not while loading): after the variants so it wins at equal specificity. */
    .ca-icon-btn:disabled:not(.ca-icon-btn--loading),
    .ca-icon-btn[aria-disabled='true']:not(.ca-icon-btn--loading) {
      color: var(--ca-icon-btn-disabled-color, var(--ca-text-disabled));
      opacity: var(--ca-icon-btn-disabled-opacity, 1);
      box-shadow: none;
    }
    .ca-icon-btn--glass:disabled:not(.ca-icon-btn--loading),
    .ca-icon-btn--glass[aria-disabled='true']:not(.ca-icon-btn--loading),
    .ca-icon-btn--filled:disabled:not(.ca-icon-btn--loading),
    .ca-icon-btn--filled[aria-disabled='true']:not(.ca-icon-btn--loading) {
      background: var(--ca-action-disabled-bg);
      border: var(--ca-icon-btn-disabled-border-width, var(--ca-border-width)) solid var(--ca-icon-btn-disabled-border-color, var(--ca-outline-default));
    }
    .ca-icon-btn--outlined:disabled:not(.ca-icon-btn--loading),
    .ca-icon-btn--outlined[aria-disabled='true']:not(.ca-icon-btn--loading) {
      background: transparent;
      border: var(--ca-icon-btn-disabled-border-width, var(--ca-border-width)) solid var(--ca-icon-btn-disabled-border-color, var(--ca-outline-default));
    }
    .ca-icon-btn--text:disabled:not(.ca-icon-btn--loading),
    .ca-icon-btn--text[aria-disabled='true']:not(.ca-icon-btn--loading) {
      background: transparent;
    }
}
</style>
