<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import Spinner from '../Spinner/Spinner.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { button } from '../../i18n/groups/button.js';
  import { announce } from '../../utils/announce.js';
  import { routed } from '../../utils/route-link.js';
  import { cueFor, soundBus, type SoundProp } from '../../utils/sound-bus.js';
  const t = useMessages(button);

  import type { ButtonVariant } from './variants.js';

  type Size = 'sm' | 'md' | 'lg';
  type Tone = 'brand' | 'neutral' | 'danger';
  type Align = 'center' | 'between' | 'start';

  /** Own props, shared by both renderings. */
  interface Own {
    /** `filled` (default) is the primary action; `glass` is a tinted surface button (blur only under the glass and frosted styles). `ghost` has no background; `text` is its deprecated alias (#1233). */
    variant?: ButtonVariant | 'destructive' | 'text';
    /**
     * `'neutral'` draws `outlined` and `ghost` without brand colour (neutral label and border), for a
     * secondary action beside a brand `filled` one. `'danger'` draws them in the error colour, for a quiet
     * destructive action (Remove, Disconnect) where the filled `destructive` is too loud. Other variants ignore it.
     */
    tone?: Tone;
    size?: Size;
    disabled?: boolean;
    /** Shows a spinner in place of `leading`, sets `aria-busy` and blocks interaction. Label is kept. */
    loading?: boolean;
    /**
     * Why the button is `disabled` (#835). The button stays focusable and tappable (`aria-disabled`
     * instead of the native attribute, which drops it from the tab order and ignores a tap), carries the
     * reason as its accessible description and refuses the action: a click, Enter, or the Enter in a
     * field that would submit its form only speak the reason. Show it on screen too, next to the
     * actions; ignored while `loading`.
     */
    disabledReason?: string;
    fullWidth?: boolean;
    /** Renders an `<a>` styled as a button. Its attributes (`download`, `rel`, `hreflang`, `ping`, `referrerpolicy`) are then accepted. */
    href?: string;
    /** Anchor target, used with `href`. `"_blank"` adds `noopener noreferrer` to any `rel` you pass. */
    target?: string;
    class?: string;
    children?: Snippet;
    leading?: Snippet;
    trailing?: Snippet;
    /**
     * Marks `trailing` as a keyboard hint (`<Kbd>`): it is hidden below `md` and on touch screens
     * (`pointer: coarse`) and takes no space there, so the button is as wide as its label alone.
     */
    trailingHint?: boolean;
    /**
     * `'between'` pins the label to the start and `trailing` to the end (use with `fullWidth` or a
     * fixed width); `'start'` pins everything to the start (a vertical list of full-width actions).
     * The loading spinner stays in the leading slot. Default `'center'`.
     */
    align?: Align;
    onclick?: (e: MouseEvent) => void;
    'aria-label'?: string;
    /**
     * Plays `press` on pointer down and `release` on pointer up (a cue name replaces `press`) when the
     * optional `@codeatlasdev/ui/sound` entry is imported and the user turned sound on. Never the only signal.
     */
    sound?: SoundProp;
  }
  type Overridden = keyof Own | 'type' | 'form';
  // Attributes only one element has. The other branch types them `never`: TypeScript accepts an
  // excess property that exists in ANY union member until `href` narrows it, so without this
  // `<Button download>` (no href) would compile and then be spread on a <button>.
  type AnchorOnly = Exclude<keyof HTMLAnchorAttributes, keyof HTMLButtonAttributes | Overridden>;
  type ButtonOnly = Exclude<keyof HTMLButtonAttributes, keyof HTMLAnchorAttributes | Overridden>;
  /** The anchor's attributes (`download`, `rel`, `hreflang`, `ping`, `referrerpolicy`...) without the ones Button owns. */
  type AnchorAttributes = Omit<HTMLAnchorAttributes, Overridden> & Partial<Record<ButtonOnly, never>>;
  /** The button's attributes (`form`, `formaction`, `name`, `value`...) without the ones Button owns. */
  type ButtonAttributes = Omit<HTMLButtonAttributes, Overridden> & Partial<Record<AnchorOnly, never>>;

  /** With `href` it renders an `<a>` and takes the anchor's attributes. */
  type LinkProps = Own & AnchorAttributes & {
    href: string;
    /** MIME type hint of the linked resource. */
    type?: string;
    form?: never;
  };

  /** Without `href` it renders a `<button>` and takes the button's attributes. */
  type ButtonProps = Own & ButtonAttributes & {
    href?: undefined;
    target?: undefined;
    /**
     * Button type, default `'button'`. A submit button outside its `<form>` (a Dialog `actions`
     * footer) names it with `form="<form id>"`. The `string & {}` keeps the three values as
     * suggestions and still accepts the widened `string` that svelte-check emits for a static
     * `type="submit"` when the app has no `strict`; without it that call fails with `form: never`.
     */
    type?: 'button' | 'submit' | 'reset' | (string & {});
    /** `id` of the `<form>` this button submits, for a button outside it (a Dialog `actions` footer, a sticky action bar). A link rejects it. */
    form?: string;
  };

  type Props = LinkProps | ButtonProps;

  let {
    variant = 'filled',
    tone,
    size = 'md',
    disabled = false,
    loading = false,
    disabledReason,
    type,
    fullWidth = false,
    href,
    target,
    class: className = '',
    children,
    leading,
    trailing,
    trailingHint = false,
    align = 'center',
    onclick,
    'aria-label': ariaLabel,
    sound,
    ...restProps
  }: Props = $props();

  // `rest` is a union (anchor | button attributes); each element receives only its own half.
  const rest = $derived(restProps as AnchorAttributes & ButtonAttributes);

  // `text` is IconButton's old name for `ghost`, accepted here as a deprecated alias (#1233). No dev warning:
  // Button stays free of `devWarn` (the "Button only" tree-shaking budget); IconButton warns.
  const look = $derived(variant === 'text' ? 'ghost' : variant);

  const isDisabled = $derived(disabled || loading);
  // A disabled button with a reason stays reachable: `aria-disabled` only, the click refused here.
  const reasoned = $derived(disabled && !loading && !!disabledReason);
  const reasonId = $props.id();
  const describedBy = $derived(
    reasoned ? `${rest['aria-describedby'] ?? ''} ${reasonId}`.trim() : rest['aria-describedby']
  );
  function refuse(e: MouseEvent) {
    e.preventDefault();
    announce(disabledReason ?? '', 'assertive');
  }
  // Busy: never the native `disabled`, which drops the keyboard focus on the page body (#2237).
  const busy = (e: MouseEvent) => (e.preventDefault(), e.stopPropagation());
  const neutral = $derived(tone === 'neutral' && (look === 'outlined' || look === 'ghost'));
  const danger = $derived(tone === 'danger' && (look === 'outlined' || look === 'ghost'));

  // A new tab must not reach `window.opener`: add the tokens to whatever `rel` the caller passed (#290).
  const rel = $derived(
    target === '_blank' ? `${rest.rel ?? ''} noopener noreferrer`.trim() : (rest.rel ?? undefined)
  );

  // Tell assistive tech when the busy state ends (aria-busy alone is not announced on change).
  let wasLoading = false;
  $effect(() => {
    if (wasLoading && !loading) announce(t().button.loaded);
    wasLoading = loading;
  });
  const pressCue = $derived(cueFor(sound, 'press'));
  // The cues chain after the caller's pointer handlers; `rest` is read through the shape both elements share.
  type Pointer = (e: PointerEvent) => void;
  const down = (e: PointerEvent) => {
    (rest.onpointerdown as Pointer | undefined)?.(e);
    if (pressCue && !isDisabled) soundBus.emit(pressCue);
  };
  const up = (e: PointerEvent) => {
    (rest.onpointerup as Pointer | undefined)?.(e);
    if (pressCue && !isDisabled) soundBus.emit('release');
  };
  const spinnerSize = $derived(size === 'lg' ? 18 : size === 'md' ? 16 : 14);
  // One class list and one content for both elements (<a> and <button>).
  const classes = $derived(['ca-btn', `ca-btn--${look}`, `ca-btn--${size}`, className, {
    'ca-btn--neutral': neutral, 'ca-btn--brand': tone === 'brand' && (look === 'outlined' || look === 'ghost'), 'ca-btn--danger': danger, 'ca-btn--between': align === 'between',
    'ca-btn--start': align === 'start', 'ca-btn--full-width': fullWidth, 'ca-btn--loading': loading,
  }]);
</script>

{#snippet content()}
  {#if loading}
    <span class="ca-btn__leading" aria-hidden="true"><Spinner size={spinnerSize} /></span>
  {:else if leading}
    <span class="ca-btn__leading" aria-hidden="true">{@render leading()}</span>
  {/if}
  {#if children}<span class="ca-btn__label">{@render children()}</span>{/if}
  {#if trailing}
    <span class={['ca-btn__trailing', { 'ca-btn__trailing--hint': trailingHint }]} aria-hidden="true">{@render trailing()}</span>
  {/if}
{/snippet}

{#if href}
  <a
    {...rest}
    {href}
    {target}
    {type}
    {rel}
    class={classes}
    data-ca-edge={look === 'outlined' || undefined}
    aria-disabled={isDisabled}
    aria-busy={loading || undefined}
    tabindex={isDisabled && !reasoned ? -1 : undefined}
    aria-label={ariaLabel}
    aria-describedby={describedBy}
    data-ca-reason={reasoned || undefined}
    onclick={reasoned ? refuse : isDisabled ? (e) => e.preventDefault() : routed(onclick)}
    onpointerdown={down}
    onpointerup={up}
  >{@render content()}</a>
{:else}
  <button
    {...rest}
    type={(type as 'button' | 'submit' | 'reset' | undefined) ?? 'button'}
    disabled={isDisabled && !reasoned && !loading}
    class={classes}
    data-ca-edge={look === 'outlined' || undefined}
    aria-disabled={isDisabled}
    aria-busy={loading || undefined}
    onclick={loading ? busy : reasoned ? refuse : onclick}
    aria-label={ariaLabel}
    aria-describedby={describedBy}
    data-ca-reason={reasoned || undefined}
    onpointerdown={down}
    onpointerup={up}
  >{@render content()}</button>
{/if}
{#if reasoned}<span id={reasonId} hidden>{disabledReason}</span>{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-btn {
      --ca-btn-shade: oklch(0 0 0);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ca-btn-gap, var(--ca-space-1-5));
      border-radius: var(--ca-radius-control);
      border: none;
      cursor: pointer;
      font-family: var(--ca-font-sans);
      font-weight: var(--ca-btn-font-weight, var(--ca-font-weight-medium));
      letter-spacing: var(--ca-btn-letter-spacing, var(--ca-label-tracking));
      line-height: var(--ca-btn-line-height, inherit);
      text-decoration: none;
      /* Never wider than its container: a label that does not fit (200% text, a narrow card) wraps inside the
         button, which grows from its size's height as a floor (#1861). One-line labels look the same. A definite
         `fit-content` height (not `auto`) keeps a flex or grid row from stretching it to a taller neighbour, as the
         fixed height did, while a column still stretches its width. */
      block-size: fit-content;
      max-inline-size: 100%;
      text-align: center;
      overflow-wrap: break-word;
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard),
        border-color var(--ca-paint-fast) var(--ca-ease-standard),
        box-shadow var(--ca-paint-fast) var(--ca-ease-standard),
        opacity var(--ca-duration-fast) var(--ca-ease-standard);
    }

    /* Disabled is drawn from tokens, never from opacity: the label keeps a defined contrast
       (--ca-text-disabled is >= 3:1 on every surface and on the disabled fill). Each variant
       below restates it, so none keeps its enabled fill under a dimmed label. A loading button
       is busy, not unavailable: it keeps its enabled look (see the loading rule). */
    .ca-btn:disabled,
    .ca-btn[aria-disabled='true'] {
      cursor: not-allowed;
      pointer-events: none;
    }
    /* A disabled button with a reason takes the tap, so it can say why (#835). */
    .ca-btn[data-ca-reason] {
      pointer-events: auto;
    }

    /* Sizes: md aligns with TextField/Select height (--ca-control-height). Every value reads a
       component token first (--ca-btn-<size>-*, then --ca-btn-*): unset, it is the 4.5.0 look. */
    .ca-btn--sm {
      gap: var(--ca-btn-sm-gap, var(--ca-btn-gap, var(--ca-space-1-5)));
      min-height: var(--ca-btn-sm-height, var(--ca-control-height-sm));
      padding: 0 var(--ca-btn-sm-padding-x, var(--ca-space-2-5));
      font-size: var(--ca-btn-sm-font-size, var(--ca-font-size-body2));
      font-weight: var(--ca-btn-sm-font-weight, var(--ca-btn-font-weight, var(--ca-font-weight-medium)));
      letter-spacing: var(--ca-btn-sm-letter-spacing, var(--ca-btn-letter-spacing, var(--ca-label-tracking)));
    }
    .ca-btn--md {
      gap: var(--ca-btn-md-gap, var(--ca-btn-gap, var(--ca-space-1-5)));
      min-height: var(--ca-btn-md-height, var(--ca-control-height));
      padding: 0 var(--ca-btn-md-padding-x, var(--ca-control-px));
      font-size: var(--ca-btn-md-font-size, var(--ca-font-size-button));
      font-weight: var(--ca-btn-md-font-weight, var(--ca-btn-font-weight, var(--ca-font-weight-medium)));
      letter-spacing: var(--ca-btn-md-letter-spacing, var(--ca-btn-letter-spacing, var(--ca-label-tracking)));
    }
    .ca-btn--lg {
      gap: var(--ca-btn-lg-gap, var(--ca-btn-gap, var(--ca-space-1-5)));
      min-height: var(--ca-btn-lg-height, var(--ca-control-height-lg));
      padding: 0 var(--ca-btn-lg-padding-x, var(--ca-space-5));
      font-size: var(--ca-btn-lg-font-size, var(--ca-font-size-dialog));
      font-weight: var(--ca-btn-lg-font-weight, var(--ca-btn-font-weight, var(--ca-font-weight-medium)));
      letter-spacing: var(--ca-btn-lg-letter-spacing, var(--ca-btn-letter-spacing, var(--ca-label-tracking)));
    }

    /* Touch: every size reaches the 44px target; --ca-btn-touch-height is the explicit opt-out (e.g. 36px in a
       dense focus mode). sm and md keep their own height when it is larger; lg takes the touch floor. */
    @media (pointer: coarse) {
      .ca-btn--sm { min-height: max(var(--ca-btn-sm-height, var(--ca-control-height-sm)), var(--ca-btn-touch-height, var(--ca-touch-target))); }
      .ca-btn--md { min-height: max(var(--ca-btn-md-height, var(--ca-control-height)), var(--ca-btn-touch-height, var(--ca-touch-target))); }
      .ca-btn--lg { min-height: var(--ca-btn-touch-height, var(--ca-touch-target)); }
    }

    /* Native-feeling press on touch devices. */
    @media (hover: none) and (prefers-reduced-motion: no-preference) {
      .ca-btn { transition-property: background, color, border-color, box-shadow, opacity, scale; }
      .ca-btn:active:not(:disabled, [aria-disabled='true']) { scale: 0.97; transition-duration: var(--ca-duration-press); }
    }

    /* Filled */
    .ca-btn--filled {
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
    }
    .ca-btn--filled:hover:not(:disabled) {
      background: var(--ca-brand-fill-hover);
    }
    .ca-btn--filled:active:not(:disabled) {
      background: var(--ca-brand-fill-hover);
      box-shadow: inset 0 var(--ca-border-width) var(--ca-space-0-5) color-mix(in oklab, var(--ca-btn-shade) 15%, transparent);
    }

    /* Glass */
    .ca-btn--glass {
      background: var(--ca-glass-tint);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      color: var(--ca-text-primary);
      box-shadow: var(--ca-glass-shadow);
    }
    .ca-btn--glass:hover:not(:disabled) {
      background: var(--ca-glass-tint-thick);
    }

    /* Outlined */
    .ca-btn--outlined {
      background: transparent;
      border: var(--ca-border-width) solid color-mix(in oklab, var(--ca-brand-main) var(--ca-btn-secondary-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-outline-control));
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-btn-secondary-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
    }
    .ca-btn--outlined:hover:not(:disabled) {
      background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 8%, transparent) var(--ca-btn-secondary-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-hover));
    }

    /* Ghost */
    .ca-btn--ghost {
      background: transparent;
      border: var(--ca-btn-ghost-border-width, var(--ca-border-width)) solid transparent;
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-btn-secondary-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-secondary));
    }
    .ca-btn--ghost:hover:not(:disabled) {
      background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 8%, transparent) var(--ca-btn-secondary-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-hover));
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-btn-secondary-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
    }

    /* `tone="brand"` (outlined, ghost): the brand label and border, opt in. */
    .ca-btn--brand.ca-btn--outlined {
      border-color: var(--ca-brand-main);
      color: var(--ca-brand-text);
    }
    .ca-btn--brand.ca-btn--ghost {
      color: var(--ca-brand-text);
    }
    .ca-btn--brand:is(.ca-btn--outlined, .ca-btn--ghost):hover:not(:disabled) {
      background: color-mix(in oklab, var(--ca-brand-main) 8%, transparent);
    }

    /* Neutral tone (outlined, ghost): a secondary action next to a brand one. Label, border and the
       hover/pressed fills come from neutral tokens, never --ca-brand-*. */
    .ca-btn--neutral.ca-btn--outlined {
      border-color: var(--ca-outline-control);
      color: var(--ca-text-primary);
    }
    .ca-btn--neutral.ca-btn--ghost {
      color: var(--ca-text-secondary);
    }
    .ca-btn--neutral:hover:not(:disabled) {
      background: var(--ca-action-hover);
    }
    .ca-btn--neutral.ca-btn--ghost:hover:not(:disabled) {
      color: var(--ca-text-primary);
    }
    .ca-btn--neutral:active:not(:disabled) {
      background: var(--ca-action-selected);
      color: var(--ca-text-primary);
    }

    /* Danger tone (outlined, ghost): a quiet destructive action. Label, border and tints come from the error
       semantic; the tints stop at 10% so the label keeps 4.5:1 on them in every preset (#700, contrast.test.ts). */
    .ca-btn--danger.ca-btn--outlined {
      border-color: var(--ca-semantic-error);
      color: var(--ca-semantic-error);
    }
    .ca-btn--danger.ca-btn--ghost {
      color: var(--ca-semantic-error);
    }
    .ca-btn--danger:hover:not(:disabled) {
      background: color-mix(in oklab, var(--ca-semantic-error) 6%, transparent);
    }
    .ca-btn--danger:active:not(:disabled) {
      background: color-mix(in oklab, var(--ca-semantic-error) 10%, transparent);
    }

    /* Destructive */
    .ca-btn--destructive {
      background: var(--ca-semantic-error-fill);
      color: var(--ca-semantic-error-contrast);
    }
    .ca-btn--destructive:hover:not(:disabled) {
      background: color-mix(in oklab, var(--ca-semantic-error-fill) 85%, var(--ca-btn-shade));
    }

    /* A wrapping label never squeezes the icon or the shortcut hint. */
    .ca-btn__leading,
    .ca-btn__trailing {
      display: flex;
      flex: none;
      align-items: center;
    }

    /* align="between": label at the start, trailing slot at the end; align="start": all at the start. The spinner is the leading
       slot, so loading does not move it. */
    .ca-btn--between,
    .ca-btn--between.ca-btn--full-width,
    .ca-btn--start,
    .ca-btn--start.ca-btn--full-width {
      justify-content: flex-start;
    }
    .ca-btn--between .ca-btn__trailing {
      margin-inline-start: auto;
    }

    /* trailingHint: a keyboard hint is meaningless without a keyboard or room for it. display: none
       removes the slot from the flex row, so its gap goes with it. */
    @media (max-width: 899.98px), (pointer: coarse) {
      .ca-btn__trailing--hint { display: none; }
    }

    /* Disabled look, per variant. Declared after the variants so it wins at equal specificity;
       loading is excluded (busy, not unavailable). */
    .ca-btn:disabled:not(.ca-btn--loading),
    .ca-btn[aria-disabled='true']:not(.ca-btn--loading) {
      color: var(--ca-btn-disabled-color, var(--ca-text-disabled));
      background: var(--ca-btn-disabled-bg, var(--ca-action-disabled-bg));
      border-color: var(--ca-btn-disabled-border-color, var(--ca-outline-default));
      opacity: var(--ca-btn-disabled-opacity, 1);
      box-shadow: none;
    }
    .ca-btn--filled:disabled:not(.ca-btn--loading),
    .ca-btn--filled[aria-disabled='true']:not(.ca-btn--loading),
    .ca-btn--destructive:disabled:not(.ca-btn--loading),
    .ca-btn--destructive[aria-disabled='true']:not(.ca-btn--loading),
    .ca-btn--glass:disabled:not(.ca-btn--loading),
    .ca-btn--glass[aria-disabled='true']:not(.ca-btn--loading),
    .ca-btn--outlined:disabled:not(.ca-btn--loading),
    .ca-btn--outlined[aria-disabled='true']:not(.ca-btn--loading) {
      border: var(--ca-btn-disabled-border-width, var(--ca-border-width)) solid var(--ca-btn-disabled-border-color, var(--ca-outline-default));
    }
    .ca-btn--ghost:disabled:not(.ca-btn--loading),
    .ca-btn--ghost[aria-disabled='true']:not(.ca-btn--loading) {
      background: transparent;
      border-color: transparent;
    }

    /* Loading: keeps the enabled look (it is busy, not unavailable); only the cursor changes.
       The spinner is tinted to the button's text color so it stays legible on every variant. */
    .ca-btn.ca-btn--loading[aria-disabled='true'] {
      cursor: progress;
    }
    .ca-btn--loading :global(.ca-spinner__track) {
      stroke: color-mix(in oklab, currentColor 25%, transparent);
    }
    .ca-btn--loading :global(.ca-spinner__arc) {
      stroke: currentColor;
    }

    .ca-btn--full-width {
      width: 100%;
      justify-content: center;
    }
}
</style>
