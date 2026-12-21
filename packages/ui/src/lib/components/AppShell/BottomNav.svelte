<script lang="ts">
  import { Ellipsis } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import type { Component } from 'svelte';
  import { X } from '@lucide/svelte';
  import type { Navigate, NavDestination, NavModule, NavMoreGroup, NavMoreSheetProps } from './types.js';
  import { isPlainClick, routeLink } from '../../utils/route-link.js';
  import { findActiveHrefIndex, firstModulePath, hasModuleBadge, moduleName, startsGroup } from './types.js';
  const t = useMessages(appShell);

  interface Props {
    /** The modules of the shell. Ignored when `destinations` is set. */
    modules?: NavModule[];
    activeIndex?: number;
    onSelect?: (index: number) => void;
    /**
     * Route destinations instead of modules: every tab is a link to its `href`, active on that path
     * and below it (`activeHref`), and the rest go to "More" the same way. Plain clicks go to
     * `onNavigate` when it is set; a modified click or a missing `onNavigate` leaves the browser to navigate.
     */
    destinations?: NavDestination[];
    /** Current route, for the active destination and the `aria-current` row of the "More" groups. */
    activeHref?: string;
    /** Routes a plain click on a destination (`"tab"`) or a row of `groups` (`"link"`). */
    onNavigate?: Navigate;
    /**
     * Called on `pointerdown` on a tab, so the app can preload its route before the click lands: the `href`
     * of a destination, or the first route of a module (`firstModulePath`). SvelteKit: `onPreload={preloadData}`.
     */
    onPreload?: (href: string) => void;
    /**
     * Most tabs on the bar. With more modules than this, the first `primary - 1` stay and the last
     * tab is "More", a sheet with the rest. Default 5 (4 modules + More once there are 6 or more).
     */
    primary?: number;
    /**
     * Ids of the modules (`href` of the destinations) that are tabs, in bar order. Every other one goes to "More",
     * which shows only when something is left. Replaces `primary`; an unknown id is skipped.
     */
    tabs?: string[];
    /**
     * Swap the built-in "More" dialog for another component, e.g. the exported `NavMoreSheet`
     * (a full `Sheet` with swipe-to-dismiss and an exit animation). Opt-in because `Sheet` adds
     * about 10 kB gzip to the shell; the built-in dialog needs nothing the shell does not bundle.
     */
    moreSheet?: Component<NavMoreSheetProps>;
    /** Grouped link rows for the "More" sheet, in place of the grid of the modules that did not fit. Rendered by `NavMoreSheet` only. */
    groups?: NavMoreGroup[];
    /** Extra content in the "More" sheet under the modules (search, account, sign out). */
    overflow?: Snippet;
    class?: string;
  }

  let {
    modules = [],
    activeIndex = -1,
    onSelect,
    destinations,
    activeHref,
    onNavigate,
    onPreload,
    primary = 5,
    tabs,
    moreSheet,
    groups,
    overflow,
    class: className = '',
  }: Props = $props();

  // Destinations are drawn as modules (same tab, same badge, same "More" rules); the link is read back from `destinations`.
  type LinkModule = NavModule & { href?: string };
  let items = $derived<LinkModule[]>(
    destinations
      ? destinations.map((d) => ({ ...d, id: d.href, basePath: d.href, items: [] }))
      : modules
  );
  let routed = $derived(destinations ? findActiveHrefIndex(items.map((m) => m.href ?? ''), activeHref ?? '') : activeIndex);
  // The tab under a press is current at once (the route arrives a frame or a fetch later). It holds only
  // while the route is the one it was pressed on: any route change, or a press that turns into a scroll
  // (`pointercancel`), hands `current` back to the route.
  let pressed = $state<{ index: number; on: string | number | undefined } | null>(null);
  let routeKey = $derived(destinations ? activeHref : activeIndex);
  let current = $derived(pressed && pressed.on === routeKey ? pressed.index : routed);
  function press(i: number) {
    pressed = { index: i, on: routeKey };
    const mod = items[i] as LinkModule;
    onPreload?.(mod.href ?? firstModulePath(mod));
  }
  let cap = $derived(Math.max(2, Math.floor(primary)));
  let visibleIdx = $derived.by(() => {
    if (tabs) return tabs.map((id) => items.findIndex((m) => m.id === id)).filter((i) => i >= 0);
    return Array.from({ length: items.length > cap ? cap - 1 : items.length }, (_, i) => i);
  });
  let restIdx = $derived(items.map((_, i) => i).filter((i) => !visibleIdx.includes(i)));
  let overflowing = $derived(restIdx.length > 0);
  let rest = $derived(restIdx.map((i) => items[i]));
  // The More tab is current when the active module lives in the sheet.
  let moreActive = $derived(restIdx.includes(current));
  // The More dot wears the tone of the first hidden module that has a badge (not of `rest[0]`, which may have none).
  let moreMarker = $derived(rest.find((m) => hasModuleBadge(m)));

  let moreOpen = $state(false);
  const uid = $props.id();
  const moreTitleId = `${uid}-more`;
  const name = (mod: NavModule) => moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new });
  /** The tab shows `shortLabel` (#1339): the name says what is visible, the title the full name. */
  const tab = (mod: NavModule): NavModule => (mod.shortLabel ? { ...mod, label: mod.shortLabel } : mod);
  const full = (mod: NavModule) => mod.fullLabel ?? mod.label;
  const hrefOf = (i: number): string | undefined => (items[i] as LinkModule).href;

  /** showModal() on mount; the opener gets focus back when the dialog closes. */
  function modal(dialog: HTMLElement) {
    if (!(dialog instanceof HTMLDialogElement)) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus();
    };
  }

  /** A module tab selects; a destination is a link: a plain click goes to the router, anything else is the browser's. */
  function act(e: MouseEvent | undefined, i: number, closing = false) {
    if (closing) moreOpen = false;
    const href = hrefOf(i);
    if (href === undefined) onSelect?.(i);
    else if (!e) onNavigate?.(href, 'tab');
    else if (!routeLink(e, onNavigate, 'tab') && !isPlainClick(e)) pressed = null; // a new tab: this page stays where it is
  }
</script>

{#snippet tabBody(mod: NavModule, i: number)}
  <span class="ca-bottom-nav__icon">
    <mod.icon size={22} stroke-width={i === current ? 2 : 1.5} />
    <NavModuleBadge module={mod} />
  </span>
  <span class="ca-bottom-nav__label">{tab(mod).label}</span>
{/snippet}

{#snippet moreBody(mod: NavModule, i: number)}
  <span class="ca-bottom-nav__more-icon">
    <mod.icon size={22} stroke-width={i === current ? 2 : 1.5} />
    <NavModuleBadge module={mod} />
  </span>
  <span class="ca-bottom-nav__more-label">{mod.label}</span>
{/snippet}

<nav class="ca-bottom-nav glass-chrome-layer {className}" aria-label={t().appShell.moduleNavigation} {@attach fixedBar('bottom')}>
  {#each visibleIdx as i}
    {@const mod = items[i]}
    {@const href = hrefOf(i)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <svelte:element
      this={href === undefined ? 'button' : 'a'}
      class={['ca-bottom-nav__btn', { 'ca-bottom-nav__btn--active': i === current }]}
      type={href === undefined ? 'button' : undefined}
      {href}
      aria-label={name(tab(mod))}
      title={full(mod) !== tab(mod).label ? full(mod) : undefined}
      aria-current={i === current ? 'page' : undefined}
      onpointerdown={(e: PointerEvent) => e.button === 0 && press(i)}
      onpointercancel={() => (pressed = null)}
      onclick={(e: MouseEvent) => act(e, i)}
    >{@render tabBody(mod, i)}</svelte:element>
  {/each}
  {#if overflowing}
    <button
      class={['ca-bottom-nav__btn', { 'ca-bottom-nav__btn--active': moreActive }]}
      type="button"
      aria-current={moreActive ? 'page' : undefined}
      aria-haspopup="dialog"
      aria-label={moreMarker ? `${t().appShell.more}, ${t().appShell.new}` : undefined}
      onclick={() => (moreOpen = true)}
    >
      <span class="ca-bottom-nav__icon">
        <Ellipsis size={22} stroke-width={moreActive ? 2 : 1.5} />
        {#if moreMarker}<NavModuleBadge module={{ ...moreMarker, badge: 'dot' }} />{/if}
      </span>
      <span class="ca-bottom-nav__label">{t().appShell.more}</span>
    </button>
  {/if}
</nav>

{#if overflowing && moreSheet}
  {@const Sheet = moreSheet}
  <Sheet
    bind:open={moreOpen}
    title={t().appShell.more}
    modules={items}
    {rest}
    visibleCount={visibleIdx.length}
    activeIndex={current}
    close={() => (moreOpen = false)}
    {groups}
    {activeHref}
    {onNavigate}
    {overflow}
    onPick={(i, e) => act(e, i, true)}
  />
{:else if overflowing && moreOpen}
  <!-- Built-in "More": a plain native modal <dialog>. The browser supplies the top layer, the inert
       page, the focus trap, Escape (`close`) and focus restore; a click on the backdrop lands on the
       dialog itself. No exit animation, no swipe, and none of the layer engine in the shell's
       bundle: that is what NavMoreSheet adds. -->
  <dialog
    class="ca-bottom-nav__dialog"
    tabindex="-1" aria-labelledby={moreTitleId}
    {@attach modal}
    onclose={() => (moreOpen = false)}
    onclick={(e) => { if (e.target === e.currentTarget) moreOpen = false; }}
  >
    <div class="ca-bottom-nav__dialog-head">
      <h2 id={moreTitleId} class="ca-bottom-nav__dialog-title">{t().appShell.more}</h2>
      <button type="button" class="ca-bottom-nav__dialog-close" aria-label={t().appShell.closeMore} onclick={() => (moreOpen = false)}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
    <ul class="ca-bottom-nav__more" role="list">
      {#each rest as mod, j}
        {@const i = restIdx[j]}
        {@const href = hrefOf(i)}
        <li class={{ 'ca-bottom-nav__more-li--group-start': startsGroup(rest, j) }}>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <svelte:element
            this={href === undefined ? 'button' : 'a'}
            class={['ca-bottom-nav__more-btn', { 'ca-bottom-nav__more-btn--active': i === current }]}
            type={href === undefined ? 'button' : undefined}
            {href}
            aria-label={name(mod)}
            aria-current={i === current ? 'page' : undefined}
            onclick={(e: MouseEvent) => act(e, i, true)}
          >{@render moreBody(mod, i)}</svelte:element>
        </li>
      {/each}
    </ul>
    {#if overflow}
      <div class="ca-bottom-nav__more-extra">{@render overflow()}</div>
    {/if}
  </dialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      /* The bar's own background runs through the home-indicator inset: no dark band below it. */
      box-sizing: border-box;
      min-height: calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom));
      padding: 0 var(--ca-safe-right) var(--ca-safe-bottom) var(--ca-safe-left);
      display: none;
      flex-direction: row;
      align-items: stretch;
      z-index: var(--ca-z-nav);
      /* Opaque so the safe-area strip matches the bar and Safari 26 tints its toolbar
         from it (it samples background-color of fixed edge elements, not images). */
      background-color: var(--ca-chrome-surface);
      box-shadow: inset 0 var(--ca-border-width) 0 var(--ca-outline-subtle);
    }

    @media (max-width: 899.98px) {
      .ca-bottom-nav {
        display: flex;
      }
    }

    /* Inside a shell with `mobileBreakpoint`, the layout it measured decides at any width (#1172). */
    :global([data-ca-shell='mobile']) .ca-bottom-nav {
      display: flex;
    }
    :global([data-ca-shell='desktop']) .ca-bottom-nav {
      display: none;
    }

    .ca-bottom-nav__btn {
      /* Equal columns that may shrink below content width, so 5 items fit at 320px. */
      flex: 1 1 0;
      min-width: 0;
      min-height: var(--ca-touch-target);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-1);
      background: transparent;
      border: none;
      text-decoration: none;
      cursor: pointer;
      color: var(--ca-text-secondary);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
      padding: var(--ca-space-1) var(--ca-space-0-5);
      -webkit-tap-highlight-color: transparent;
    }

    .ca-bottom-nav__btn--active {
      color: var(--ca-brand-text);
    }

    /* Sliding indicator (`slideMarkers()` from @codeatlasdev/ui/motion, #1098): one bar over the tabs, moved by
       custom properties alone. The columns are equal, so tab i of n is i whole bar-widths from the start; the
       transition runs on the duration token (0 under reduced motion). Up to 8 tabs, the most a bar holds. */
    :global(:root[data-ca-markers] .ca-bottom-nav) {
      --ca-nav-n: 1;
      --ca-nav-i: 0;
    }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(2):last-child)) { --ca-nav-n: 2; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(3):last-child)) { --ca-nav-n: 3; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(4):last-child)) { --ca-nav-n: 4; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(5):last-child)) { --ca-nav-n: 5; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(6):last-child)) { --ca-nav-n: 6; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(7):last-child)) { --ca-nav-n: 7; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(8):last-child)) { --ca-nav-n: 8; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(2).ca-bottom-nav__btn--active)) { --ca-nav-i: 1; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(3).ca-bottom-nav__btn--active)) { --ca-nav-i: 2; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(4).ca-bottom-nav__btn--active)) { --ca-nav-i: 3; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(5).ca-bottom-nav__btn--active)) { --ca-nav-i: 4; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(6).ca-bottom-nav__btn--active)) { --ca-nav-i: 5; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(7).ca-bottom-nav__btn--active)) { --ca-nav-i: 6; }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> :nth-child(8).ca-bottom-nav__btn--active)) { --ca-nav-i: 7; }
    :global(:root[data-ca-markers] .ca-bottom-nav::before) {
      content: '';
      position: absolute;
      top: 0;
      inset-inline-start: var(--ca-safe-left);
      width: calc((100% - var(--ca-safe-left) - var(--ca-safe-right)) / var(--ca-nav-n));
      height: var(--ca-border-width-focus);
      box-sizing: border-box;
      border-inline: var(--ca-space-4) solid transparent;
      background: var(--ca-brand-fill);
      background-clip: padding-box;
      border-radius: var(--ca-radius-pill);
      translate: calc(var(--ca-nav-i) * 100%) 0;
      opacity: 0;
      transition:
        translate var(--ca-duration-base) var(--ca-ease-standard),
        opacity var(--ca-paint-fast) var(--ca-ease-standard);
      pointer-events: none;
    }
    :global(:root[data-ca-markers] .ca-bottom-nav:has(> .ca-bottom-nav__btn--active)::before) {
      opacity: 1;
    }
    @media (forced-colors: active) {
      :global(:root[data-ca-markers] .ca-bottom-nav::before) {
        background-color: Highlight;
      }
    }

    /* A group of the "More" list starts on its own row, under a hairline. */
    .ca-bottom-nav__more-li--group-start {
      grid-column-start: 1;
      padding-top: var(--ca-space-2);
      box-shadow: inset 0 var(--ca-border-width) 0 var(--ca-outline-subtle);
    }

    .ca-bottom-nav__btn { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    .ca-bottom-nav__icon {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .ca-bottom-nav__label {
      display: block;
      max-width: 100%;
      /* 11px floor: tab labels are read at arm length, never shrunk "to fit". */
      font-size: var(--ca-font-size-micro);
      font-weight: var(--ca-font-weight-medium);
      line-height: var(--ca-line-height-tight);
      text-align: center;
      overflow-wrap: anywhere;
    }
}
</style>
