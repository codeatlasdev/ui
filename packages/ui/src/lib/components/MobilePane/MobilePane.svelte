<script lang="ts">
  import '../layer-text.css';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { mobilePane } from '../../i18n/groups/mobilePane.js';
  import type { Snippet } from 'svelte';
  import { ArrowLeft } from '@lucide/svelte';
    import { keyboardAware } from '../../actions/keyboard-aware.js';
  import { createPresence } from '../../primitives/index.js';
  import { modalLayer } from '../Dialog/modal-layer.svelte.js';
  import IconButton from '../Button/IconButton.svelte';
  import MobileHeader from '../AppShell/MobileHeader.svelte';
  const t = useMessages(mobilePane);

  /**
   * MobilePane: a full-screen layer above the shell for mobile drill-down
   * (chat thread, history, detail). Replaces a hand-rolled `position: fixed`.
   *
   * Header with a back button, a body with its own scroll (`overscroll-behavior: contain`),
   * safe-area insets on every side and virtual keyboard awareness. The pane is a modal layer
   * (a native `<dialog>` in the top layer, on the shared layer stack): Escape closes, focus
   * moves into it on open and returns to the opener on close, and with the overlay-history
   * bridge (`bridgeOverlaysToHistory`, `<OverlayHistory />`) the browser's Back closes it.
   *
   * Usage:
   *   <MobilePane bind:open title="Maria" onback={() => (chatId = null)}>
   *     <Messages />
   *   </MobilePane>
   */
  interface Props extends Omit<HTMLDialogAttributes, 'open' | 'title' | 'children' | 'class' | 'role' | 'aria-label'> {
    /** Visibility (bindable). The back button and Escape set it to `false`. */
    open?: boolean;
    /** Header title and accessible name of the pane. */
    title: string;
    /** Called after the back button or Escape closes the pane. */
    onback?: () => void;
    /** Scrollable body. */
    children: Snippet;
    /** Right side of the header. */
    actions?: Snippet;
    /** Replaces the title text in the header (e.g. avatar + name); `title` remains the accessible name. */
    headerTitle?: Snippet;
    /**
     * `true` (default): the body scrolls. `false`: the body is a non-scrolling flex column,
     * for layouts with their own scrollable area and a fixed composer (chat).
     */
    scroll?: boolean;
    /** Give the pane a browser-history entry under the overlay-history bridge (Back closes it). Default `true`. */
    history?: boolean;
    class?: string;
  }

  let {
    open = $bindable(false),
    title,
    onback,
    children,
    actions,
    headerTitle,
    scroll = true,
    history = true,
    class: className = '',
    ...rest
  }: Props = $props();

  const presence = createPresence(() => open);

  function close() {
    open = false;
    onback?.();
  }
</script>

{#if presence.present}
  <!-- An explicit role keeps `[role="dialog"]` selectors (and every engine) seeing the dialog. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <dialog {...rest}
    class="ca-mobile-pane {className}"
    role="dialog"
    aria-label={title}
    data-state={open ? 'open' : 'closed'}
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss: close, outside: false, initial: 'container', closing: !open, history }))}
    {@attach keyboardAware()}
  >
    <MobileHeader class="ca-mobile-pane__header" title={title} titleSlot={headerTitle}>
      {#snippet leading()}
        <IconButton variant="ghost" aria-label={t().mobilePane.back} onclick={close}>
          <ArrowLeft size={22} aria-hidden="true" />
        </IconButton>
      {/snippet}
      {#snippet trailing()}
        {#if actions}{@render actions()}{/if}
      {/snippet}
    </MobileHeader>

    <div class={['ca-mobile-pane__body', { 'ca-mobile-pane__body--fixed': !scroll }]}>
      {@render children()}
    </div>
  </dialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* A modal <dialog> in the top layer: reset the UA box (margin, border, max size, padding).
       The pane is the visual viewport box (iOS keeps the layout viewport full height under the
       keyboard), so keyboardAware's inset padding is zeroed here: the box already ends on the keyboard. */
    .ca-mobile-pane {
      --ca-kb-inset: 0px;
      position: fixed;
      inset: var(--ca-app-top, 0px) 0 auto 0;
      margin: 0;
      padding: 0;
      border: 0;
      width: 100%;
      max-width: none;
      max-height: none;
      height: var(--ca-app-h);
      background: var(--ca-surface-base);
      /* Goes on under the keyboard, which is translucent on iOS: the page behind never shows there (#2868). */
      box-shadow: 0 calc(var(--ca-viewport-gap, 0px) / 2) 0 0 var(--ca-surface-base), 0 var(--ca-viewport-gap, 0px) 0 0 var(--ca-surface-base);
      outline: none;
      /* The UA gives <dialog> overflow:auto. The body has its own scroller; if the
         dialog itself scrolls (focus reveal, keyboard resize) the header leaves
         the top and an empty band appears above it. clip, unlike hidden, is not
         a scroll container, so not even scrollIntoView can move it. */
      overflow: clip;
      scroll-padding: 0;
    }

    .ca-mobile-pane[open] {
      display: flex;
      flex-direction: column;
    }

    /* In from the side the next screen lives on, and back out to it. The fill mode leaves no transform
       behind once open: it would become the containing block of fixed content inside the pane. */
    .ca-mobile-pane[data-state='open'] {
      animation: ca-mobile-pane-in var(--ca-enter-slow) var(--ca-ease-decelerate) backwards;
    }
    .ca-mobile-pane[data-state='closed'] {
      animation: ca-mobile-pane-out var(--ca-enter-base) var(--ca-ease-standard) forwards;
    }
    .ca-mobile-pane:dir(rtl) {
      --ca-mobile-pane-offset: -100%;
    }
    /* The pane covers the screen: a dimmed page beside it while it slides would only flash. */
    .ca-mobile-pane::backdrop {
      background: transparent;
    }
    @keyframes ca-mobile-pane-in {
      from { transform: translateX(var(--ca-mobile-pane-offset, 100%)); }
    }
    @keyframes ca-mobile-pane-out {
      to { transform: translateX(var(--ca-mobile-pane-offset, 100%)); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-mobile-pane[data-state] { animation: none; }
    }

    /* The header already adds --ca-safe-top/left/right. Inside a flex column it must not grow. */
    .ca-mobile-pane :global(.ca-mobile-pane__header) {
      flex: 0 0 auto;
    }

    /* The body has made the room for the home indicator: a composer or a bar inside does not make it again (#2868). */
    .ca-mobile-pane__body > :global(*) { --ca-safe-bottom: 0px; }
    /* Scrolled into view whole, with its box and its ring. */
    .ca-mobile-pane :global(:where(input, textarea)) { scroll-margin-block: var(--ca-space-6); }
    .ca-mobile-pane__body {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-bottom: var(--ca-safe-bottom);
      padding-left: var(--ca-safe-left);
      padding-right: var(--ca-safe-right);
    }

    .ca-mobile-pane__body--fixed {
      overflow: hidden;
    }
}
</style>
