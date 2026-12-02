<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { drawer } from '../../i18n/groups/drawer.js';
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { createIds, createPresence } from '../../primitives/index.js';
  import { modalLayer } from '../Dialog/modal-layer.svelte.js';
  import { fitActions } from '../Dialog/fit-actions.js';
  import { X } from '@lucide/svelte';
  import '../Dialog/dialog.css';
  const t = useMessages(drawer);

  /**
   * Drawer: side panel, second layer.
   *
   * Same architecture as Dialog:
   *   overlay  → blur(4px) + dark scrim over the page
   *   panel    → solid surface, slides in from the side
   *
   * Usage:
   *   <Drawer bind:open title="Filters" side="right">
   *     …content…
   *   </Drawer>
   *
   * Name: `title` (visible, or `hideTitle` for screen readers only), or `aria-label`, or
   * `aria-labelledby` pointing at your own heading. Other attributes (`id`, `data-*`) reach the
   * `<dialog>`.
   */

  interface Props extends Omit<HTMLDialogAttributes, 'children' | 'open' | 'title' | 'class' | 'role' | 'onclose' | 'oncancel'> {
    open?:         boolean;
    side?:         'left' | 'right' | 'bottom';
    /** Heading of the default header, and the accessible name of the panel. */
    title?:        string;
    /** Keeps `title` as the accessible name but hides the heading visually; the header shrinks to the close button. */
    hideTitle?:    boolean;
    /** Omits the header (and its close button) and the body padding: the content brings its own header, close button and scroll area. Name the panel with `title` (screen readers only), `aria-label` or `aria-labelledby`. */
    chromeless?:   boolean;
    /** Width (left/right). Default: 360px */
    width?:        string;
    /** Below this breakpoint (`sm` 600px, `md` 900px, `lg` 1200px) a left/right panel is exactly the viewport width and height (`--ca-vh`), without radius, border or the page strip; safe-area padding is kept. */
    fullBleedBelow?: 'sm' | 'md' | 'lg';
    /** Render inside its container (absolute, no top layer, scroll lock or focus trap) so it follows a `data-preset` island. Default false. */
    inline?:       boolean;
    /** Give the layer a browser-history entry under the overlay-history bridge, so Back closes it. Default true. */
    history?:      boolean;
    class?:        string;
    children?:     Snippet;
    actions?:      Snippet;
    onOpenChange?: (open: boolean) => void;
  }

  const uid = $props.id();
  const ids = createIds(uid);

  let {
    open      = $bindable(false),
    side      = 'right',
    title,
    hideTitle = false,
    chromeless = false,
    width     = '360px',
    fullBleedBelow,
    inline    = false,
    history   = true,
    class: className = '',
    children,
    actions,
    onOpenChange,
    style,
    'aria-labelledby': ariaLabelledby,
    ...rest
  }: Props = $props();

  // An explicit aria-labelledby/aria-label (own header, hidden title) replaces the title reference.
  const labelledby = $derived(
    ariaLabelledby ?? (rest['aria-label'] || !title ? undefined : ids.part('title'))
  );

  const presence = createPresence(() => open);

  function change(next: boolean) {
    if (next === open) return;
    open = next;
    onOpenChange?.(next);
  }
</script>

{#if presence.present}
  <!-- An explicit role keeps `[role="dialog"]` selectors (and every engine) seeing the dialog. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <dialog
    {...rest}
    class="ca-overlay ca-overlay--drawer ca-drawer ca-drawer--{side} {inline ? 'ca-overlay--inline' : ''} {className}"
    role="dialog"
    tabindex="-1"
    data-ca-blur="sheet"
    aria-labelledby={labelledby}
    data-state={open ? 'open' : 'closed'}
    data-chromeless={chromeless ? '' : undefined}
    data-full-bleed={fullBleedBelow}
    data-inline={inline ? '' : undefined}
    style="--drawer-w:{width};{style ?? ''}"
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss: () => change(false), initial: 'container', closing: !open, inline, history }))}
  >
    {#if chromeless}
      {#if title}
        <h2 id={ids.part('title')} class="ca-sr-only">{title}</h2>
      {/if}
    {:else}
      <div class="ca-drawer__header" class:ca-drawer__header--bare={hideTitle}>
        {#if title}
          <h2 id={ids.part('title')} class="ca-drawer__title" class:ca-sr-only={hideTitle}>{title}</h2>
        {/if}
        <button type="button" class="ca-layer-close" aria-label={t().drawer.close} onclick={() => change(false)}>
          <X size={16} stroke-width={2} />
        </button>
      </div>
    {/if}

    <div class="ca-drawer__body">
      {@render children?.()}
    </div>

    {#if actions && !chromeless}
      <div class="ca-drawer__actions" {@attach fitActions}>
        {@render actions()}
      </div>
    {/if}
  </dialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The panel is a native <dialog> in the top layer: no z-index needed. */

    /* ── Drawer panel ───────────────────────────────────────────── */
    :global(dialog.ca-drawer) {
      position: fixed;
      inset: auto;
      margin: 0;
      background: var(--ca-sheet-bg);
      border: var(--ca-border-width) solid var(--ca-sheet-border);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: var(--ca-sheet-shadow);
    }
    :global(dialog.ca-drawer:not([open])) {
      display: none;
    }

    /* ── Side variants ──────────────────────────────────────────── */
    :global(dialog.ca-drawer--right) {
      top: 0; bottom: 0; right: 0;
      height: auto;
      width: var(--drawer-w, 360px);
      max-width: calc(100vw - var(--ca-space-12));
      border-radius: var(--ca-radius-xl) 0 0 var(--ca-radius-xl);
      border-right: none;
    }
    :global(dialog.ca-drawer--left) {
      top: 0; bottom: 0; left: 0;
      height: auto;
      width: var(--drawer-w, 360px);
      max-width: calc(100vw - var(--ca-space-12));
      border-radius: 0 var(--ca-radius-xl) var(--ca-radius-xl) 0;
      border-left: none;
    }
    :global(dialog.ca-drawer--bottom) {
      bottom: var(--ca-viewport-gap, 0px); left: 0; right: 0;
      width: 100%;
      height: auto;
      max-height: calc(var(--ca-app-h) * 0.85);
      border-radius: var(--ca-radius-xl) var(--ca-radius-xl) 0 0;
      border-bottom: none;
    }

    /* ── Animations: right ─────────────────────────────────────── */
    :global(dialog.ca-drawer--right[data-state='open']) {
      animation: ca-drawer-right-in var(--ca-enter-base) var(--ca-ease-decelerate) both;
    }
    :global(dialog.ca-drawer--right[data-state='closed']) {
      animation: ca-drawer-right-out var(--ca-enter-fast) var(--ca-ease-standard) both;
    }

    /* ── Animations: left ──────────────────────────────────────── */
    :global(dialog.ca-drawer--left[data-state='open']) {
      animation: ca-drawer-left-in var(--ca-enter-base) var(--ca-ease-decelerate) both;
    }
    :global(dialog.ca-drawer--left[data-state='closed']) {
      animation: ca-drawer-left-out var(--ca-enter-fast) var(--ca-ease-standard) both;
    }

    /* ── Animations: bottom ────────────────────────────────────── */
    :global(dialog.ca-drawer--bottom[data-state='open']) {
      animation: ca-drawer-bottom-in var(--ca-enter-base) var(--ca-ease-decelerate) both;
    }
    :global(dialog.ca-drawer--bottom[data-state='closed']) {
      animation: ca-drawer-bottom-out var(--ca-enter-fast) var(--ca-ease-standard) both;
    }

    /* ── Header ─────────────────────────────────────────────────── */
    :global(.ca-drawer__header) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-2);
      padding: var(--ca-space-4) var(--ca-space-5);
      flex-shrink: 0;
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    /* hideTitle: the heading is screen-reader-only, so the close button alone sits at the end. */
    :global(.ca-drawer__header--bare) {
      justify-content: flex-end;
      border-bottom: none;
      padding-bottom: 0;
    }

    :global(.ca-drawer__title) {
      font-size: var(--ca-font-size-body1);
      font-family: var(--ca-font-display);
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      margin: 0;
      flex: 1;
      line-height: var(--ca-line-height-body);
    }

    /* ── Body ───────────────────────────────────────────────────── */
    :global(.ca-drawer__body) {
      /* Content-sized base, not `flex: 1` (base 0): a bottom panel has no height of its own, and Safari
         on iOS 26 sized it from that 0 base, collapsing the body (#1535). min-height: 0 still scrolls it. */
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: var(--ca-space-5);
      min-height: 0;
    }

    /* The body scrolls: a card (it clips its overflow) is never squeezed to fit it by a larger text size (#1657). */
    :global(dialog.ca-drawer:not([data-chromeless]) .ca-drawer__body) > :global(*) { flex-shrink: 0; }

    /* Chromeless: edge-to-edge body; a child (own header + scroll area) fills it. */
    :global(dialog.ca-drawer[data-chromeless] .ca-drawer__body) {
      padding: 0;
    }

    /* Full bleed on small viewports: the panel is the viewport (width, --ca-vh), no radius or
       border, content kept clear of the notch and home indicator. Breakpoints are the package
       scale (sm 600, md 900, lg 1200; max = N - 0.02). */
    @media (max-width: 599.98px) {
      :global(dialog.ca-drawer[data-full-bleed='sm']:is(.ca-drawer--left, .ca-drawer--right)) {
        width: 100%;
        max-width: none;
        top: var(--ca-app-top, 0px);
        bottom: auto;
        height: var(--ca-app-h);
        border-radius: 0;
        border: none;
        padding: var(--ca-safe-top) var(--ca-safe-right) var(--ca-safe-bottom) var(--ca-safe-left);
        box-sizing: border-box;
      }
    }
    @media (max-width: 899.98px) {
      :global(dialog.ca-drawer[data-full-bleed='md']:is(.ca-drawer--left, .ca-drawer--right)) {
        width: 100%;
        max-width: none;
        top: var(--ca-app-top, 0px);
        bottom: auto;
        height: var(--ca-app-h);
        border-radius: 0;
        border: none;
        padding: var(--ca-safe-top) var(--ca-safe-right) var(--ca-safe-bottom) var(--ca-safe-left);
        box-sizing: border-box;
      }
    }
    @media (max-width: 1199.98px) {
      :global(dialog.ca-drawer[data-full-bleed='lg']:is(.ca-drawer--left, .ca-drawer--right)) {
        width: 100%;
        max-width: none;
        top: var(--ca-app-top, 0px);
        bottom: auto;
        height: var(--ca-app-h);
        border-radius: 0;
        border: none;
        padding: var(--ca-safe-top) var(--ca-safe-right) var(--ca-safe-bottom) var(--ca-safe-left);
        box-sizing: border-box;
      }
    }

    /* ── Footer actions ─────────────────────────────────────────── */
    :global(.ca-drawer__actions) {
      display: flex;
      justify-content: flex-end;
      gap: var(--ca-space-2);
      padding: var(--ca-space-3) var(--ca-space-5);
      flex-shrink: 0;
      border-top: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    /* One line or a stack, never an orphan or a button off the panel (#1350, fitActions). */
    :global(.ca-drawer__actions[data-stacked]) {
      flex-direction: column-reverse;
      align-items: stretch;
    }

    /* ── Keyframes ──────────────────────────────────────────────── */
    @keyframes ca-drawer-right-in {
      from { transform: translateX(100%); opacity: 0.6; }
      to   { transform: translateX(0);    opacity: 1;   }
    }
    @keyframes ca-drawer-right-out {
      from { transform: translateX(0);    opacity: 1;   }
      to   { transform: translateX(100%); opacity: 0;   }
    }

    @keyframes ca-drawer-left-in {
      from { transform: translateX(-100%); opacity: 0.6; }
      to   { transform: translateX(0);     opacity: 1;   }
    }
    @keyframes ca-drawer-left-out {
      from { transform: translateX(0);     opacity: 1;   }
      to   { transform: translateX(-100%); opacity: 0;   }
    }

    @keyframes ca-drawer-bottom-in {
      from { transform: translateY(100%); opacity: 0.6; }
      to   { transform: translateY(0);    opacity: 1;   }
    }
    @keyframes ca-drawer-bottom-out {
      from { transform: translateY(0);    opacity: 1;   }
      to   { transform: translateY(100%); opacity: 0;   }
    }
}
</style>
