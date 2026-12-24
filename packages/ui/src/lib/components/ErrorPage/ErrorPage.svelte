<script lang="ts">
  import type { Snippet } from 'svelte';
  import './error-inline.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { errorPage } from '../../i18n/groups/errorPage.js';
  import Button from '../Button/Button.svelte';
  import { ArrowLeft, Home, RefreshCw, AlertTriangle, Search, ServerCrash } from '@lucide/svelte';
  const t = useMessages(errorPage);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'role'> {
    /** HTTP status shown as the large number. `null` hides it (an error with no status, like a failed query). */
    status?: number | null;
    message?: string;
    /** The id your logs have for this error, shown small and selectable so a person can send it to support. */
    errorId?: string;
    /** Override the title shown above the message */
    title?: string;
    /** Hide the back/home action buttons */
    hideActions?: boolean;
    /** Shows a primary retry button that calls this. */
    onretry?: () => void;
    /** Label of the retry button. Defaults to a localised "Try again". */
    retryLabel?: string;
    /** Extra buttons in the same row, after retry ("Report problem"). Shown with or without `onretry`. */
    actions?: Snippet;
    /** Fill the space of the content it replaces instead of the viewport; the title becomes an `h2`. */
    inline?: boolean;
    /** Height to keep, any CSS length (the content it replaces), so nothing shifts. */
    minHeight?: string;
    /** `role="alert"`: only for an error that appears after the user did something. */
    alert?: boolean;
    class?: string;
  }

  let {
    status = 500,
    message,
    errorId,
    title,
    hideActions = false,
    onretry,
    retryLabel,
    actions,
    inline = false,
    minHeight,
    alert = false,
    class: className = '',
    ...rest
  }: Props = $props();

  // Derived title + icon per status
  const icons: Record<number, typeof Home> = { 404: Search, 403: AlertTriangle, 500: ServerCrash, 503: ServerCrash };

  // An explicit `message` wins over the preset hint; unknown statuses fall back to a generic title.
  let preset = $derived.by(() => {
    const m = t().errorPage;
    const known = status === 404 || status === 403 || status === 500 || status === 503 ? m[status] : undefined;
    return {
      title: known?.title ?? m.fallbackTitle,
      hint: message ?? known?.hint ?? m.defaultMessage,
      Icon: (status !== null && icons[status]) || AlertTriangle,
    };
  });
  let displayTitle = $derived(title ?? preset.title);
  let IconComponent = $derived(preset.Icon);

  function goBack() { history.back(); }
  function goHome() { location.href = '/'; }
</script>

<div {...rest}
  class="ca-error-page {className}"
  style:--ca-error-page-min={minHeight}
  role={alert ? 'alert' : undefined}
  data-status={status ?? undefined}
  data-inline={inline ? '' : undefined}
>
  <div class="ca-error-page__inner">
    <!-- Status glow bubble -->
    <div class="ca-error-page__bubble" data-ca-blur="regular" aria-hidden="true">
      <IconComponent size={32} stroke-width={1.5} />
    </div>

    {#if status !== null}<p class="ca-error-page__status">{status}</p>{/if}
    <svelte:element this={inline ? 'h2' : 'h1'} class="ca-error-page__title">{displayTitle}</svelte:element>
    <p class="ca-error-page__hint">{preset.hint}</p>
    {#if errorId}<p class="ca-error-page__id">{t().errorPage.errorId}: <code>{errorId}</code></p>{/if}

    {#if onretry || actions || !hideActions}
      <div class="ca-error-page__actions">
        {#if onretry}
          <Button onclick={onretry}>
            {#snippet leading()}<RefreshCw size={16} />{/snippet}
            {retryLabel ?? t().errorPage.retry}
          </Button>
        {/if}
        {@render actions?.()}
        {#if !hideActions}
        <Button variant="outlined" onclick={goBack}>
          {#snippet leading()}<ArrowLeft size={16} class="ca-x-back" />{/snippet}
          {t().errorPage.goBack}
        </Button>
        <Button onclick={goHome}>
          {#snippet leading()}<Home size={16} />{/snippet}
          {t().errorPage.home}
        </Button>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-error-page {
      min-height: var(--ca-error-page-min, var(--ca-vh));
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--ca-space-6);
    }

    .ca-error-page__inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: var(--ca-space-4);
      max-width: var(--ca-error-page-inner-max-width, calc(var(--ca-space-unit) * 120));
    }

    .ca-error-page__bubble {
      width: var(--ca-error-page-bubble-size, calc(var(--ca-space-unit) * 18));
      height: var(--ca-error-page-bubble-size, calc(var(--ca-space-unit) * 18));
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: color-mix(in oklab, var(--ca-brand-main) 12%, transparent);
      border: var(--ca-border-width) solid color-mix(in oklab, var(--ca-brand-main) 25%, transparent);
      color: var(--ca-brand-text);
      margin-bottom: var(--ca-space-2);
    }

    .ca-error-page__status {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-bold);
      letter-spacing: var(--ca-overline-tracking);
      text-transform: uppercase;
      font-variant-numeric: tabular-nums;
      color: var(--ca-brand-text);
      margin: 0;
    }

    .ca-error-page__title {
      font-family: var(--ca-font-display);
      font-size: var(--ca-error-page-title-font-size, clamp(var(--ca-font-size-h3), 4vw, var(--ca-font-size-h1)));
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      line-height: var(--ca-error-page-title-leading, 1.15);
      color: var(--ca-text-primary);
      margin: 0;
    }

    .ca-error-page__hint {
      font-size: var(--ca-font-size-body1);
      color: var(--ca-text-secondary);
      line-height: var(--ca-line-height-prose);
      margin: 0;
      max-width: var(--ca-error-page-hint-max-width, calc(var(--ca-space-unit) * 90));
    }

    .ca-error-page__id {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      overflow-wrap: anywhere;
    }

    /* One click or tap takes the whole id. */
    .ca-error-page__id code { user-select: all; }

    .ca-error-page__actions {
      display: flex;
      gap: var(--ca-space-2-5);
      flex-wrap: wrap;
      justify-content: center;
      margin-top: var(--ca-space-2);
    }

    :global(:dir(rtl)) .ca-error-page__actions :global(.ca-x-back) { scale: -1 1; }
}
</style>
