<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { Snippet } from 'svelte';
  import SkipLink from '../SkipLink/SkipLink.svelte';
  import { getInitials } from '../../utils/format.js';
  import { routed } from '../../utils/route-link.js';

  /**
   * AuthLayout: two-column layout for authentication pages.
   *
   * Left column: dark background with a brand gradient, animated blobs, logo and a `panel` slot for decorative
   * content (quote, steps, etc.). Right column: light background, centers `children` (the form).
   * Panel tone: `panelTone="flat"` (or a `flat`/`outlined` surface style, with the default
   * `auto`) paints a solid `--ca-auth-panel-bg` and drops the blobs. `--ca-auth-panel-bg`
   * overrides the background in any tone. `--ca-auth-panel-width` (44%) sizes the panel.
   *
   * Inside the `panel` slot, use the CSS vars defined here (derived from `--ca-auth-panel-fg`,
   * white by default on the brand gradient, `--ca-text-primary` on a flat panel):
   *   --panel-text-primary   → fg at 95%
   *   --panel-text-secondary → fg at 60% (flat panel: --ca-text-secondary)
   *   --panel-text-tertiary  → fg at 35% (flat panel: --ca-text-hint)
   *   --panel-surface        → fg at 10%
   *   --panel-surface-active → fg at 18%
   *   --panel-border         → fg at 14%
   *
   * Usage:
   *   <AuthLayout logoName="My App">   (or {#snippet brand()} for an SVG logo)
   *     {#snippet panel()}
   *       <blockquote class="quote">…</blockquote>
   *     {/snippet}
   *     <MyForm />
   *   </AuthLayout>
   */

  interface Props {
    /** Replaces the mark, e.g. an SVG wordmark. Pass `logoName` as well to render a name next to it. */
    brand?:    Snippet;
    /** Text inside the logo square. @default the initials of `logoName` */
    logoMark?: string;
    /** Name of the app beside the mark. With no name, mark or `brand` there is no logo. */
    logoName?: string;
    logoHref?: string;
    /**
     * While the side panel is hidden, `true` shows a compact strip with the
     * brand above the form. A `header` snippet replaces the strip.
     */
    mobileBrand?: boolean;
    /**
     * Panel background. `brand` is the brand gradient with animated blobs; `flat` is a solid
     * `--ca-auth-panel-bg` with no blobs (design systems that forbid gradients); `auto` (default)
     * is `flat` under the `flat` and `outlined` surface styles and `brand` otherwise. `none` paints nothing
     * (transparent, no blobs, no hairline): the `panel` snippet owns the backdrop, a WebGL scene say, and the
     * brand gradient is never rasterized under it. `--ca-auth-panel-bg` still wins.
     */
    panelTone?: 'auto' | 'brand' | 'flat' | 'none';
    /** Side column content: a quote, steps, or (with `panelBleed`) a map or image. */
    panel?:    Snippet;
    /** Which side the panel sits on. */
    panelSide?: 'left' | 'right';
    /**
     * `true` fills the panel edge to edge with the `panel` snippet: no padding,
     * no logo, no decorative blobs. The panel sticks to the viewport height.
     */
    panelBleed?: boolean;
    /** Viewport width from which the panel shows: `expanded` 840px, `md` 900px, `lg` 1200px. Below it only the form shows. */
    panelHidden?: 'expanded' | 'md' | 'lg';
    /**
     * Bar across the top of the form column (logo, language switcher, CTA).
     * Sticks to the top with the safe-area inset and replaces the mobile brand strip.
     */
    header?:   Snippet;
    /** Horizontal alignment of the form: centered (default) or flush to the start. */
    align?:    'center' | 'start';
    /** Form column */
    children?: Snippet;
  }

  let {
    brand,
    logoMark,
    logoName,
    logoHref = '/',
    mobileBrand = true,
    panel,
    panelSide = 'left',
    panelTone = 'auto',
    panelBleed = false,
    panelHidden = 'md',
    header,
    align = 'center',
    children,
  }: Props = $props();

  const PANEL_FROM = { expanded: 840, md: 900, lg: 1200 } as const;
  const mark = $derived(logoMark ?? getInitials(logoName, { empty: '' }));
  const branded = $derived(!!brand || !!mark);

  // The panel is hidden with CSS from the first paint, then unmounted while hidden once measured on the client, so a
  // map, video or image in it is never fetched on mobile. Server and first render keep it mounted: no mismatch.
  let panelShown = $state(true);
  $effect(() => {
    const mq = matchMedia(`(min-width: ${PANEL_FROM[panelHidden]}px)`);
    const sync = () => (panelShown = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });
</script>

{#snippet logo(markClass: string, nameClass: string)}
  {#if brand}{@render brand()}{:else}
    <div class={markClass} aria-hidden={logoName ? 'true' : undefined}>{mark}</div>
  {/if}
  {#if logoName}<span class={nameClass}>{logoName}</span>{/if}
{/snippet}

<SkipLink />
<div
  class={['ca-auth', { 'ca-auth--right': panelSide === 'right' }]}
  data-panel-hidden={panelHidden}
  data-panel-tone={panelTone}
>
  <aside class={['ca-auth__panel', { 'ca-auth__panel--bleed': panelBleed }]}>
    {#if panelBleed}
      {#if panelShown}{@render panel?.()}{/if}
    {:else}
      <div class="ca-auth__panel-inner">
        {#if branded}
          <a href={linkUrl(logoHref)} class="ca-auth__logo" onclick={routed()}>
            {@render logo('ca-auth__mark', 'ca-auth__name')}
          </a>
        {/if}

        {#if panel && panelShown}
          <div class="ca-auth__slot">
            {@render panel()}
          </div>
        {/if}

        {#if panelTone !== 'flat' && panelTone !== 'none'}
          <div class="ca-auth__blobs" aria-hidden="true">
            <div class="ca-auth__blob ca-auth__blob--a"></div>
            <div class="ca-auth__blob ca-auth__blob--b"></div>
            <div class="ca-auth__blob ca-auth__blob--c"></div>
          </div>
        {/if}
      </div>
    {/if}
  </aside>

  {#if header}
    <div class={['ca-auth__col ca-auth__col--framed', { 'ca-auth__col--start': align === 'start' }]}>
      <header class="ca-auth__header">{@render header()}</header>
      <main class="ca-auth__main" id="main" tabindex="-1">{@render children?.()}</main>
    </div>
  {:else}
    <main class={['ca-auth__col', { 'ca-auth__col--start': align === 'start' }]} id="main" tabindex="-1">
      {#if mobileBrand && branded}
        <a href={linkUrl(logoHref)} class="ca-auth__mobile-brand" onclick={routed()}>
          {@render logo('ca-auth__mobile-mark', 'ca-auth__mobile-name')}
        </a>
      {/if}
      {@render children?.()}
    </main>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-auth {
      display: flex;
      min-height: var(--ca-vh);
      background: var(--ca-surface-base);
      --_edge: -1; /* the panel's inner edge: its right side (-1), its left side with panelSide="right" (1) */
    }

    /* ── Left column, always dark ──────────────────────── */
    .ca-auth__panel {
      --ca-auth-panel-shade-top: oklch(0.10 0 0);
      --ca-auth-panel-shade-bottom: oklch(0.08 0 0);
      flex: 0 0 var(--ca-auth-panel-width, 44%);
      position: relative;
      /* clip, not hidden: hidden makes a scroll container, and the sticky content below would stick to it. */
      overflow: clip;
      /* --ca-auth-panel-bg overrides the whole background (a color or a gradient). */
      background: var(--ca-auth-panel-bg, linear-gradient(
        145deg,
        color-mix(in oklab, var(--ca-brand-main) 60%, var(--ca-auth-panel-shade-top)) 0%,
        color-mix(in oklab, var(--ca-brand-main) 30%, var(--ca-auth-panel-shade-bottom)) 100%
      ));
      --ca-auth-panel-fg: oklch(1 0 0);
      color: var(--ca-auth-panel-fg); /* what the app writes here inherits it (#2803) */
      display: flex;
      /* Beside a form taller than the screen the content stays at the top and follows the scroll
         (.ca-auth__panel-inner is sticky, one screen tall), never centred against the whole form (#1351). */
      align-items: flex-start;
      justify-content: center;
    }

    /* Over the page colour `base.css` gives headings; no specificity, so an app class wins. */
    :global(:where(.ca-auth__panel) :where(h1, h2, h3, h4, h5, h6, [role='heading'])) { color: inherit; }

    /* Flat tone: a solid surface with a hairline, no gradient, no blobs. `auto` follows the
       surface style; `flat` and `brand` are explicit. */
    .ca-auth[data-panel-tone='flat'] .ca-auth__panel,
    :global([data-style='flat']) .ca-auth[data-panel-tone='auto'] .ca-auth__panel,
    :global([data-style='outlined']) .ca-auth[data-panel-tone='auto'] .ca-auth__panel {
      background: var(--ca-auth-panel-bg, var(--ca-surface-raised));
      --ca-auth-panel-fg: var(--ca-text-primary);
      box-shadow: inset calc(var(--ca-border-width) * var(--_edge)) 0 0 var(--ca-outline-subtle);
    }
    /* None: the page shows through; text follows the theme like a flat panel. */
    .ca-auth[data-panel-tone='none'] .ca-auth__panel {
      background: var(--ca-auth-panel-bg, transparent);
      --ca-auth-panel-fg: var(--ca-text-primary);
    }
    .ca-auth[data-panel-tone='none'] .ca-auth__slot {
      --panel-text-secondary: var(--ca-text-secondary);
      --panel-text-tertiary:  var(--ca-text-hint);
    }
    :global([data-style='flat']) .ca-auth[data-panel-tone='auto'] .ca-auth__blobs,
    :global([data-style='outlined']) .ca-auth[data-panel-tone='auto'] .ca-auth__blobs {
      display: none;
    }

    /* A flat panel is an ordinary surface: secondary and tertiary are the theme's AA-checked text tokens. An alpha
       mix of the foreground is only legible over the dark brand gradient (#440: 2.21:1 in light). */
    .ca-auth[data-panel-tone='flat'] .ca-auth__slot,
    :global([data-style='flat']) .ca-auth[data-panel-tone='auto'] .ca-auth__slot,
    :global([data-style='outlined']) .ca-auth[data-panel-tone='auto'] .ca-auth__slot {
      --panel-text-secondary: var(--ca-text-secondary);
      --panel-text-tertiary:  var(--ca-text-hint);
    }

    /* Same selector as the rule above: a :global() override loses to the scoped class. The `.ca-auth` prefix keeps
       this above `.ca-auth__panel--bleed` below (#730). A hidden panel takes its neighbour's hairline (#1815). */
    @media (max-width: 899.98px) {
      .ca-auth:not([data-panel-hidden='expanded']) .ca-auth__panel { display: none; }
      .ca-auth:not([data-panel-hidden='expanded']) .ca-auth__panel + .ca-auth__col { box-shadow: none; }
    }
    /* `expanded` (840px) is a container query, so the viewport scale (600/900/1200/1536) is not extended. */
    .ca-auth[data-panel-hidden='expanded'] { container: ca-auth / inline-size; }
    @container ca-auth (max-width: 839.98px) {
      .ca-auth[data-panel-hidden='expanded'] .ca-auth__panel { display: none; }
      .ca-auth[data-panel-hidden='expanded'] .ca-auth__panel + .ca-auth__col { box-shadow: none; }
    }
    @media (max-width: 1199.98px) {
      .ca-auth[data-panel-hidden='lg'] .ca-auth__panel { display: none; }
      .ca-auth[data-panel-hidden='lg'] .ca-auth__panel + .ca-auth__col { box-shadow: none; }
    }

    /* Full-bleed panel: the slot fills it edge to edge and stays in view while the form scrolls. */
    .ca-auth__panel--bleed {
      position: sticky;
      top: 0;
      height: var(--ca-vh);
      align-self: flex-start;
      display: block;
    }
    .ca-auth__panel--bleed > :global(*) {
      width: 100%;
      height: 100%;
    }

    .ca-auth--right { --_edge: 1; }
    .ca-auth--right .ca-auth__panel { order: 2; }

    .ca-auth__panel-inner {
      position: sticky;
      top: 0;
      z-index: 1;
      box-sizing: border-box;
      min-height: var(--ca-vh);
      padding: var(--ca-space-12);
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: var(--ca-space-10);
      width: 100%;
      max-width: var(--ca-auth-panel-inner-max-width, calc(var(--ca-space-unit) * 105));
    }

    /* ── Logo ─────────────────────────────────────────────────── */
    .ca-auth__logo {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2-5);
      text-decoration: none;
    }

    .ca-auth__mark {
      width: var(--ca-control-height);
      height: var(--ca-control-height);
      border-radius: var(--ca-radius-md);
      background: color-mix(in oklab, var(--ca-auth-panel-fg) 14%, transparent);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: var(--ca-font-weight-bold);
      font-size: var(--ca-font-size-body2);
      color: color-mix(in oklab, var(--ca-auth-panel-fg) 95%, transparent);
      letter-spacing: var(--ca-heading-tracking);
      flex-shrink: 0;
    }

    .ca-auth__name {
      font-family: var(--ca-font-display);
      font-size: var(--ca-font-size-lg);
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: color-mix(in oklab, var(--ca-auth-panel-fg) 90%, transparent);
    }

    /* ── Slot: vars available to the decorative content ──────── */
    .ca-auth__slot {
      --panel-text-primary:   color-mix(in oklab, var(--ca-auth-panel-fg) 95%, transparent);
      --panel-text-secondary: color-mix(in oklab, var(--ca-auth-panel-fg) 60%, transparent);
      --panel-text-tertiary:  color-mix(in oklab, var(--ca-auth-panel-fg) 35%, transparent);
      --panel-surface:        color-mix(in oklab, var(--ca-auth-panel-fg) 10%, transparent);
      --panel-surface-active: color-mix(in oklab, var(--ca-auth-panel-fg) 18%, transparent);
      --panel-border:         color-mix(in oklab, var(--ca-auth-panel-fg) 14%, transparent);
    }

    /* ── Animated blobs ───────────────────────────────────────── */
    .ca-auth__blobs {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    .ca-auth__blob {
      position: absolute;
      border-radius: 50%;
      filter: blur(var(--ca-space-16));
      opacity: var(--ca-auth-blob-opacity, 0.18);
    }

    .ca-auth__blob--a {
      --ca-auth-blob-tint: oklch(0.90 0 0);
      width: var(--ca-auth-blob-a-size, calc(var(--ca-space-unit) * 80)); height: var(--ca-auth-blob-a-size, calc(var(--ca-space-unit) * 80));
      background: color-mix(in oklab, var(--ca-brand-main) 70%, var(--ca-auth-blob-tint));
      top: calc(var(--ca-space-20) * -1); right: calc(var(--ca-space-20) * -1);
      animation: ca-auth-float calc(var(--ca-auth-blob-a-duration, 9s) * var(--ca-motion-scale)) var(--ca-auth-blob-a-ease, ease-in-out) infinite;
    }
    .ca-auth__blob--b {
      --ca-auth-blob-tint: oklch(0.60 0.18 235);
      width: var(--ca-auth-blob-b-size, calc(var(--ca-space-unit) * 60)); height: var(--ca-auth-blob-b-size, calc(var(--ca-space-unit) * 60));
      background: color-mix(in oklch, var(--ca-brand-main) 50%, var(--ca-auth-blob-tint));
      bottom: var(--ca-auth-blob-b-bottom, calc(var(--ca-space-unit) * 15)); left: var(--ca-auth-blob-b-left, calc(var(--ca-space-unit) * -15));
      animation: ca-auth-float calc(var(--ca-auth-blob-b-duration, 12s) * var(--ca-motion-scale)) var(--ca-auth-blob-b-ease, ease-in-out) infinite reverse;
    }
    .ca-auth__blob--c {
      --ca-auth-blob-tint: oklch(0.85 0.12 150);
      width: var(--ca-auth-blob-c-size, calc(var(--ca-space-unit) * 45)); height: var(--ca-auth-blob-c-size, calc(var(--ca-space-unit) * 45));
      background: color-mix(in oklch, var(--ca-brand-main) 40%, var(--ca-auth-blob-tint));
      bottom: calc(var(--ca-space-10) * -1); right: var(--ca-auth-blob-c-right, calc(var(--ca-space-unit) * 15));
      animation: ca-auth-float calc(var(--ca-auth-blob-c-duration, 15s) * var(--ca-motion-scale)) var(--ca-auth-blob-c-ease, ease-in-out) infinite var(--ca-auth-blob-c-delay, 3s);
    }

    @keyframes ca-auth-float {
      0%, 100% { transform: translate(0, 0) scale(1); }
      33%       { transform: translate(var(--ca-space-3), calc(var(--ca-space-5) * -1)) scale(1.04); }
      66%       { transform: translate(calc(var(--ca-space-2) * -1), var(--ca-space-2-5)) scale(0.97); }
    }

    /* ── Form column ────────────────────────────────────────── */
    .ca-auth__col {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--ca-space-10) var(--ca-space-6);
      background: var(--ca-surface-base);
    }
    .ca-auth__col--start { align-items: flex-start; }

    /* Hairline between the columns (low contrast, not the strong outline). */
    .ca-auth__panel--bleed + .ca-auth__col { box-shadow: inset calc(var(--ca-border-width) * var(--_edge) * -1) 0 0 var(--ca-outline-subtle); }

    /* With a header the column frames a sticky bar above the centered form. */
    .ca-auth__col--framed {
      justify-content: flex-start;
      padding: 0;
    }
    .ca-auth__header {
      position: sticky;
      top: 0;
      z-index: var(--ca-z-sticky);
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-3);
      padding: calc(var(--ca-space-3) + var(--ca-safe-top)) max(var(--ca-space-6), var(--ca-safe-right)) var(--ca-space-3) max(var(--ca-space-6), var(--ca-safe-left));
      background: var(--ca-surface-base);
    }
    .ca-auth__main {
      flex: 1;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--ca-space-10) max(var(--ca-space-6), var(--ca-safe-right)) calc(var(--ca-space-10) + var(--ca-safe-bottom)) max(var(--ca-space-6), var(--ca-safe-left));
    }
    .ca-auth__col--start .ca-auth__main { align-items: flex-start; }

    /* ── Mobile brand strip (the side panel is hidden) ─── */
    .ca-auth__mobile-brand {
      display: none;
      align-items: center;
      gap: var(--ca-space-2);
      margin-bottom: var(--ca-space-6);
      text-decoration: none;
      color: var(--ca-text-primary);
    }

    .ca-auth__mobile-mark {
      width: var(--ca-space-8);
      height: var(--ca-space-8);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast, oklch(1 0 0));
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: var(--ca-font-weight-bold);
      font-size: var(--ca-font-size-caption);
      letter-spacing: var(--ca-heading-tracking);
      flex-shrink: 0;
    }

    .ca-auth__mobile-name {
      font-family: var(--ca-font-display);
      font-size: var(--ca-font-size-body1);
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
    }

    /* Single column: safe-area padding and the brand strip, from the width the panel hides. */
    @media (max-width: 899.98px) {
      .ca-auth:not([data-panel-hidden='expanded']) .ca-auth__col:not(.ca-auth__col--framed) {
        padding-top: calc(var(--ca-space-10) + var(--ca-safe-top));
        padding-bottom: calc(var(--ca-space-10) + var(--ca-safe-bottom));
        padding-left: max(var(--ca-space-6), var(--ca-safe-left));
        padding-right: max(var(--ca-space-6), var(--ca-safe-right));
      }
      .ca-auth:not([data-panel-hidden='expanded']) .ca-auth__mobile-brand { display: flex; }
    }
    @container ca-auth (max-width: 839.98px) {
      .ca-auth[data-panel-hidden='expanded'] .ca-auth__col:not(.ca-auth__col--framed) {
        padding-top: calc(var(--ca-space-10) + var(--ca-safe-top));
        padding-bottom: calc(var(--ca-space-10) + var(--ca-safe-bottom));
        padding-left: max(var(--ca-space-6), var(--ca-safe-left));
        padding-right: max(var(--ca-space-6), var(--ca-safe-right));
      }
      .ca-auth[data-panel-hidden='expanded'] .ca-auth__mobile-brand { display: flex; }
    }
    @media (max-width: 1199.98px) {
      .ca-auth[data-panel-hidden='lg'] .ca-auth__col:not(.ca-auth__col--framed) {
        padding-top: calc(var(--ca-space-10) + var(--ca-safe-top));
        padding-bottom: calc(var(--ca-space-10) + var(--ca-safe-bottom));
        padding-left: max(var(--ca-space-6), var(--ca-safe-left));
        padding-right: max(var(--ca-space-6), var(--ca-safe-right));
      }
      .ca-auth[data-panel-hidden='lg'] .ca-auth__mobile-brand { display: flex; }
    }

    /* ── Shared auth utility classes, available inside any AuthLayout slot ── */
    :global(.auth-quote) { margin: 0; max-width: var(--ca-auth-quote-max-width, calc(var(--ca-space-unit) * 95)); }
    :global(.auth-quote__text) {
      font-size: var(--ca-font-size-xl); line-height: var(--ca-line-height-snug); font-weight: var(--ca-font-weight-medium);
      letter-spacing: var(--ca-heading-tracking); margin: 0;
      color: var(--panel-text-primary, oklch(1 0 0 / 0.95));
    }
    :global(.auth-quote__attr) {
      font-size: var(--ca-font-size-body2); margin-top: var(--ca-space-4);
      color: var(--panel-text-secondary, oklch(1 0 0 / 0.60));
    }
}
</style>
