<script lang="ts">
  import type { Snippet } from 'svelte';
  import './error-page.css';
  import './error-inline.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { errorPage } from '../../i18n/groups/errorPage.js';
  import Button from '../Button/Button.svelte';
  import { getErrorActions } from './error-actions.js';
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
    /** The failure behind the screen, handed to the shared actions of `ErrorActions`. */
    error?: unknown;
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
    error,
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
  const shared = getErrorActions();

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

    {#if onretry || actions || shared?.() || !hideActions}
      <div class="ca-error-page__actions">
        {#if onretry}
          <Button onclick={onretry}>
            {#snippet leading()}<RefreshCw size={16} />{/snippet}
            {retryLabel ?? t().errorPage.retry}
          </Button>
        {/if}
        {#if actions}{@render actions()}{:else}{@render shared?.()?.({ error, message: preset.hint })}{/if}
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
