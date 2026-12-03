<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { asideColumn, type AsideKind } from '../../utils/aside.js';
  import { scrollFocusable as asideScroll } from '../../actions/scroll-focusable.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appForm } from '../../i18n/groups/appForm.js';
  /**
   * AppForm: page-level form layout.
   *
   * ┌──────────────────────────────────────────────────────────────┐
   * │  [←]  New User                                               │  header
   * │        Fill in the details below.                            │
   * ├──────────────────────────────────────────────────────────────┤
   * │                                                              │
   * │  ┌─ Account ──────────────────────────────────────────────┐  │
   * │  │  Name ______________   Email _______________________    │  │  body (scroll)
   * │  └────────────────────────────────────────────────────────┘  │
   * │                                                              │
   * ├──────────────────────────────────────────────────────────────┤
   * │  [Cancel]                              [Save changes]        │  footer (sticky)
   * └──────────────────────────────────────────────────────────────┘
   *
   * Minimal usage:
   *
   *   <AppForm title="New User">
   *     <FormSection title="Account">
   *       <TextField label="Name" bind:value={name} />
   *       <TextField label="Email" type="email" bind:value={email} />
   *     </FormSection>
   *     {#snippet footer()}
   *       <Button variant="ghost" href="/users">Cancel</Button>
   *       <Button variant="filled" onclick={save}>Save</Button>
   *     {/snippet}
   *   </AppForm>
   */
  import type { Snippet } from 'svelte';
  import PageBack from '../PageShell/PageBack.svelte';
  import { provideSectionHeadingLevel } from '../PageShell/heading-context.js';
  const t = useMessages(appForm);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children'> {
    title?:       string;
    description?: string;
    /** Convenience prop: renders a back-arrow button linking to this href.
     *  Ignored when a `leading` snippet is provided. */
    backHref?:    string;
    /** Accessible label for the auto-rendered back button. Default: 'Back' */
    backLabel?:   string;
    /** Runs when the back link is clicked, before it navigates. Call `e.preventDefault()` to take over
     *  (a history-aware `back(fallback)` from `@codeatlasdev/ui/kit`). */
    onback?:      (e: MouseEvent) => void;
    /** Left side of header: back button, breadcrumb.
     *  When present, overrides backHref. */
    leading?:     Snippet;
    /** Right side of header: status chip, secondary actions */
    trailing?:    Snippet;
    /** Sticky bottom bar: cancel / save / delete */
    footer?:      Snippet;
    /**
     * Inside a page that already has its own gutter and header (a `PageShell`): no header of its
     * own and no horizontal or top page padding, so the form aligns with the shell's content.
     */
    embedded?:    boolean;
    class?:       string;
    /** Companion column (preview, help, status). Beside the form from a 1280px-wide page (sticky at the top), after it below that. Rendered as `<aside>`. */
    aside?:       Snippet;
    /** Accessible name of the `<aside>` landmark. Default: 'Page sidebar' (localized). */
    asideLabel?:  string;
    /** Width of the aside column (any CSS length). Default `20rem`. */
    asideWidth?:  string;
    /**
     * What the aside holds, which sets its width (#1055): `preview` (a live preview: 2/5 of the split,
     * 26-44rem), `properties` (20rem), `help` (18rem). `asideWidth` wins.
     */
    asideKind?:   AsideKind;
    /**
     * Sticks the aside this far from the top (any CSS length; `0` inside the page's own scroller) and
     * bounds it to the screen: an aside taller than that scrolls inside.
     */
    stickyOffset?: string;
    children?:    Snippet;
  }

  // The page <h1> is rendered above; titles inside the form default to <h2>.
  provideSectionHeadingLevel();

  let {
    title,
    description,
    backHref,
    backLabel,
    onback,
    leading,
    trailing,
    footer,
    embedded = false,
    aside,
    asideLabel,
    asideWidth, asideKind, stickyOffset,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  /** True when the header row should be rendered */
  const showHeader = $derived(
    !embedded && !!(title || description || leading || trailing || backHref),
  );
</script>

<div {...rest} class="ca-app-form {className}" class:ca-app-form--embedded={embedded}>

  <!-- Header: full-width bg, content centered by --af-max -->
  {#if showHeader}
    <div class="ca-app-form__header">
      <div class="ca-app-form__header-inner">
        {#if leading}
          <div class="ca-app-form__leading">{@render leading()}</div>
        {:else if backHref}
          <div class="ca-app-form__leading">
            <PageBack href={backHref} label={backLabel} {onback} />
          </div>
        {/if}
        <div class="ca-app-form__meta">
          {#if title}<h1 class="ca-app-form__title ca-sr-only--shell">{title}</h1>{/if}
          {#if description}<p class="ca-app-form__desc">{description}</p>{/if}
        </div>
        {#if trailing}
          <div class="ca-app-form__trailing">{@render trailing()}</div>
        {/if}
      </div>
    </div>
  {/if}

  <!-- Body: the only scrollable block -->
  <div class="ca-app-form__body">
    {#if aside}
      <div class="ca-x-aside-split" style:--ca-aside-width={asideColumn(asideKind, asideWidth)} style:--ca-aside-top={stickyOffset} data-aside-bounded={stickyOffset !== undefined ? '' : undefined}>
        <div class="ca-app-form__inner">
          {@render children?.()}
        </div>
        <aside class="ca-app-form__aside" aria-label={asideLabel ?? t().appForm.aside} use:asideScroll>{@render aside()}</aside>
      </div>
    {:else}
      <div class="ca-app-form__inner">
        {@render children?.()}
      </div>
    {/if}
  </div>

  <!-- Sticky footer with glass blur -->
  {#if footer}
    <div class="ca-app-form__footer" data-ca-blur="chrome-layer" role="toolbar" aria-label={t().appForm.actions}>
      <div class="ca-app-form__footer-inner">
        {@render footer()}
      </div>
    </div>
  {/if}

</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* ── Root ──────────────────────────────────────────────────────── */
    .ca-app-form {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      width: 100%;
    }
    /* Embedded: the host page owns the gutter; every padding below reads these tokens. */
    .ca-app-form--embedded { --ca-page-px: 0px; --ca-page-px-sm: 0px; --ca-page-pt: 0px; }

    /* ── Header ─────────────────────────────────────────────────────
       Full-width border-bottom. Content centered by --af-max.
       Global padding tokens, for consistency with AppList/AppSettings.
    ────────────────────────────────────────────────────────────────── */
    .ca-app-form__header {
      flex-shrink: 0;
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    .ca-app-form__header-inner {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      padding:
        var(--ca-page-pt)
        var(--ca-page-px)
        var(--ca-space-4);
      width: 100%;
      box-sizing: border-box;
    }

    .ca-app-form__meta    { flex: 1; min-width: 0; }
    .ca-app-form__leading  { flex-shrink: 0; }
    .ca-app-form__trailing { flex-shrink: 0; }

    .ca-app-form__title {
      font-family: var(--ca-font-display);
      font-size: var(--ca-shell-title-size, var(--ca-font-size-h5));
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      margin: 0 0 var(--ca-space-0-5);
      line-height: var(--ca-line-height-tight);
    }

    .ca-app-form__desc {
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      margin: 0;
      line-height: var(--ca-line-height-snug);
    }

    /* ── Scrollable body ─────────────────────────────────────────── */
    .ca-app-form__body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .ca-app-form__body::-webkit-scrollbar      { width: var(--ca-space-1-5); }
    .ca-app-form__body::-webkit-scrollbar-track { background: transparent; }
    .ca-app-form__body::-webkit-scrollbar-thumb {
      background: var(--ca-outline-default);
      border-radius: var(--ca-radius-pill);
    }

    .ca-app-form__inner {
      padding: var(--ca-space-6) var(--ca-page-px) var(--ca-space-10);
      display: flex;
      flex-direction: column;
      gap: var(--ca-page-gap);
      box-sizing: border-box;
      width: 100%;
    }

    /* The body is the container: the aside sits beside the form once the area holds 64rem of content (a 1280px page). */
    .ca-app-form__body:has(> .ca-x-aside-split) { container-type: inline-size; }
    .ca-x-aside-split {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
    }
    .ca-app-form__aside {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-4);
      padding: 0 var(--ca-page-px) var(--ca-space-10);
    }
    .ca-x-aside-split > .ca-app-form__inner { min-width: 0; }
    @container (min-width: 64rem) {
      .ca-x-aside-split { grid-template-columns: minmax(0, 1fr) var(--ca-aside-width, 20rem); }
      .ca-app-form__aside {
        position: sticky;
        top: 0;
        padding: var(--ca-space-6) var(--ca-page-px) 0 0;
      }
    /* stickyOffset (#1055): under a fixed bar, bounded to the screen; a taller aside scrolls inside. */
    [data-aside-bounded] > .ca-app-form__aside {
      top: var(--ca-aside-top);
      max-block-size: calc(var(--ca-vh) - var(--ca-aside-top) - var(--ca-shell-inset-top, 0px) - var(--ca-shell-inset-bottom, 0px));
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    }
    @media (max-width: 599.98px) {
      .ca-app-form__aside { padding-inline: var(--ca-page-px-sm); }
    }

    /* ── Footer sticky ─────────────────────────────────────────────── */
    .ca-app-form__footer {
      flex-shrink: 0;
      border-top: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-chrome-bg);
    }

    .ca-app-form__footer-inner {
      padding: var(--ca-space-3) var(--ca-page-px);
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--ca-space-2);
      box-sizing: border-box;
      width: 100%;
    }

    /* ── Mobile ─────────────────────────────────────────────────── */
    @media (max-width: 599.98px) {
      .ca-app-form__header-inner {
        padding:
          var(--ca-space-4)
          var(--ca-page-px-sm)
          var(--ca-space-3);
      }
      .ca-app-form__inner {
        padding:
          var(--ca-space-4)
          var(--ca-page-px-sm)
          var(--ca-space-8);
      }
      .ca-app-form__footer-inner {
        padding: var(--ca-space-3) var(--ca-page-px-sm);
        padding-bottom: calc(var(--ca-space-2-5) + var(--ca-safe-bottom));
      }
    }
}
</style>
