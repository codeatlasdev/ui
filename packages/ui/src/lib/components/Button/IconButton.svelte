<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import './icon-button.css';
  import Spinner from '../Spinner/Spinner.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { button } from '../../i18n/groups/button.js';
  import { announce } from '../../utils/announce.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import { routed } from '../../utils/route-link.js';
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
    /**
     * `round`: a circle (a header tool: search, filters, more). With `ghost`, the fill also stays while the menu or panel
     * it opens is open (`aria-expanded="true"`). Default `square` (the control radius).
     */
    shape?: 'square' | 'round';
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
    tone,
    size = 'md',
    shape = 'square',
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
    class={['ca-icon-btn', `ca-icon-btn--${kind}`, `ca-icon-btn--${size}`, className, {
      'ca-icon-btn--ghost': look === 'ghost',
      'ca-icon-btn--neutral': tone === 'neutral' && look === 'outlined',
      'ca-icon-btn--brand': tone === 'brand' && look === 'outlined',
      'ca-icon-btn--danger': tone === 'danger' && (look === 'outlined' || look === 'ghost'),
      'ca-icon-btn--loading': loading, 'ca-icon-btn--round': shape === 'round',
    }]}
    data-ca-edge={look === 'outlined' || undefined}
    aria-disabled={isDisabled || undefined}
    aria-busy={loading || undefined}
    tabindex={isDisabled ? -1 : undefined}
    onclick={isDisabled ? (e) => e.preventDefault() : routed(onclick)}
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
    disabled={disabled && !loading}
    aria-label={ariaLabel}
    class={['ca-icon-btn', `ca-icon-btn--${kind}`, `ca-icon-btn--${size}`, className, {
      'ca-icon-btn--ghost': look === 'ghost',
      'ca-icon-btn--neutral': tone === 'neutral' && look === 'outlined',
      'ca-icon-btn--brand': tone === 'brand' && look === 'outlined',
      'ca-icon-btn--danger': tone === 'danger' && (look === 'outlined' || look === 'ghost'),
      'ca-icon-btn--loading': loading, 'ca-icon-btn--round': shape === 'round',
    }]}
    data-ca-edge={look === 'outlined' || undefined}
    aria-disabled={isDisabled}
    aria-busy={loading || undefined}
    onclick={loading ? (e) => (e.preventDefault(), e.stopPropagation()) : onclick}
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
    /* The spinner is another component's markup; the rest of the look is icon-button.css. */
    .ca-icon-btn--loading :global(.ca-spinner__track) {
      stroke: color-mix(in oklab, currentColor 25%, transparent);
    }
    .ca-icon-btn--loading :global(.ca-spinner__arc) {
      stroke: currentColor;
    }
}
</style>
