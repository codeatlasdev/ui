<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import { setContext } from 'svelte';
  import { Spring } from 'svelte/motion';
  import { reducedMotion } from '../../stores/reduced-motion.svelte.js';
  import type { NavExtras, NavModule, NavMoreGroup, NavMoreSheetProps, PanelOverride, PanelSlotContext, RailMoreProps, RailTooltipProps } from './types.js';
  import { clampPanelWidth, findActiveItem, firstModulePath, isNavSection, matchModuleIndex, PANEL_WIDTH } from './types.js';
  import { readShellState, shellScript, writeShellState } from './shell-state.js';
  import ShellBrand from './ShellBrand.svelte';
  import { warnSmallBrand } from '../../utils/warn-small-brand.js';
  import Rail from './Rail.svelte';
  import Panel from './Panel.svelte';
  import SidebarNav from './SidebarNav.svelte';
  import { registerHotkey } from '../../stores/hotkeys.svelte.js';
  import MobileHeader from './MobileHeader.svelte';
  import BottomNav from './BottomNav.svelte';
  import SkipLink from '../SkipLink/SkipLink.svelte';

  interface Props {
    modules:        NavModule[];
    /**
     * Hides modules the current user may not see (role, plan, feature flag). Rail, panel, bottom
     * navigation and the active-module logic all work on the filtered list, so indexes never point
     * at a hidden module. Return `true` to keep a module.
     */
    filterModules?: (module: NavModule) => boolean;
    pathname:       string;
    onNavigate?:    (path: string) => void;
    /** Called on `pointerdown` on a bottom-bar tab with the route it opens, to preload it before the click (`preloadData` in SvelteKit). */
    onPreload?:     (path: string) => void;
    defaultModule?: number;
    /**
     * Keeps the shell across page loads: panel open/closed, selected module, expanded sections
     * (localStorage) and the panel scroll (sessionStorage), restored before first paint. Turn it
     * off for demos and embeds that must always start from the defaults.
     */
    persistPanel?:  boolean;
    /**
     * Width of the navigation panel in px, for lists with long labels. Held between 160 and 480.
     * The content offset and the open/close animation follow it. With `resizablePanel` it is the
     * width used until the user drags the edge.
     */
    panelWidth?:    number;
    /**
     * Adds a drag handle (a keyboard-operable separator) on the panel's trailing edge. The width
     * the user picks is kept with `persistPanel`, like the open state, and restored before paint.
     */
    resizablePanel?: boolean;
    /**
     * Collapses the panel to the rail for a module with 2 destinations or fewer, so a short list
     * does not reserve a whole column of empty background. Off by default: a 2-item panel stays
     * open (a single-destination module never shows one either way). Opening the panel for a
     * longer module still works.
     */
    collapseShortPanel?: boolean;
    /**
     * Open state of a panel section that sets no `defaultOpen` of its own. `false` starts those
     * sections closed; the section holding the current page still opens, also when the user
     * navigates into it. A section's own `defaultOpen` and the user's last choice win over it.
     */
    sectionsDefaultOpen?: boolean;
    /**
     * `false` makes a click on a module in the rail only select it: the panel shows its items and the
     * page changes when one is clicked. By default a click also goes to the module's first page
     * (`onNavigate`). A module whose panel would not open (see `panelForSingleItem`) still navigates,
     * or it could not be reached.
     */
    navigateOnSelect?: boolean;
    /**
     * Opens the panel for a module with a single destination (title and the one item). By default such a
     * panel is skipped: it would only repeat the rail icon and the page title.
     */
    panelForSingleItem?: boolean;
    /**
     * Window width in px under which a session starts with the panel closed. It only sets the initial
     * state: nothing is written to storage, so the stored preference survives and applies again on a
     * wider window; opening or closing the panel stores the choice as usual. Resizing the window later
     * does not move the panel.
     */
    autoCollapseBelow?: number;
    /**
     * Replaces the panel title with your own header (a greeting, a workspace switcher). It receives the
     * module the panel is showing.
     */
    panelHeader?: Snippet<[PanelSlotContext]>;
    /** Content pinned to the end of the panel under the list (shortcuts, quick actions). */
    panelFooter?: Snippet<[PanelSlotContext]>;
    /**
     * Replaces the whole panel (header, list and footer) with `content`, without a route change: an
     * account panel opened from `railBottom`. Bind it (`bind:panelOverride`) and set it to open; the
     * panel's close button, Escape and a click on a module in the rail set it back to `null`, which shows
     * the active module again. It opens the panel when it was closed.
     */
    panelOverride?: PanelOverride | null;
    /**
     * What a rail too short for every module does. Unset it scrolls: an edge fade, a chevron button and the
     * active module kept in view. Pass the exported `RailMore` and the modules that fit stay while the rest go
     * to a trailing "More" menu (label, badge, shortcut). Opt-in so the measuring and the menu are only
     * bundled by apps that use them.
     */
    railOverflow?: Component<RailMoreProps>;
    /**
     * Pass the exported `RailTooltip` for a styled tooltip on each rail icon (the module's full label, its
     * `description` and its `shortcut`) in place of the browser's `title`. Opens on hover after 400ms and at
     * once on keyboard focus; touch never opens it, and the name stays the icon's `aria-label`. Opt-in so
     * the floating layer is only bundled by apps that use it.
     */
    railTooltip?: Component<RailTooltipProps>;
    /**
     * How the desktop navigation is laid out; below the mobile breakpoint every mode is the mobile header and
     * the bottom navigation, from the same `modules`.
     * - `'rail'` (default): an icon rail of modules and a panel with the current module's pages.
     * - `'sidebar'`: one column listing every module as a group with its pages; it collapses to the rail
     *   (button or `[`) and the choice is kept with `persistPanel`. `sidebarWidth` sets its width and
     *   `sidebarSurface` how the content sits beside it.
     * - `'top'`: a horizontal bar: put the exported `TopNav` (with the same `modules`) in `header`. The bar's
     *   height is the content's top inset (`--ca-shell-inset-top`) and nothing offsets the content from the left.
     */
    navigation?: 'rail' | 'sidebar' | 'top';
    /** `navigation="sidebar"`: its width when open, in px. Default 264. */
    sidebarWidth?: number;
    /**
     * `navigation="sidebar"`: `'inset'` (default) lays the content on its own raised sheet inset from the
     * window, the sidebar on the window colour around it; `'flush'` keeps one plane with a hairline between;
     * `'floating'` lifts the sidebar itself off the window edges as a card.
     */
    sidebarSurface?: 'inset' | 'flush' | 'floating';
    /**
     * Enables `onReorder` on sections and modules: pass the exported `NavReorder` component.
     * Opt-in so the drag engine is only bundled by apps that reorder.
     */
    reorder?:       NavExtras['reorder'];
    /**
     * Renders `NavItem.actions` as a "…" menu: pass the exported `NavItemMenu` component.
     * Opt-in so DropdownMenu is only bundled by apps that use per-item menus.
     */
    itemMenu?:      NavExtras['itemMenu'];
    /**
     * A persistent background layer (map, canvas, video, 3D scene) rendered ONCE, full-bleed under
     * the content and beside the Rail / above the BottomNav, so it keeps its state (camera, GPU
     * context, selection) while the pages change. The snippet receives `{ hidden }`: pause rendering
     * while it is true. The content region passes pointer events through to the stage; give a page's
     * panels `class="ca-stage-panel"` (or `pointer-events: auto`) to keep them interactive. The shell
     * paints nothing behind the content when a stage is set, so the stage shows.
     */
    stage?:         Snippet<[{ hidden: boolean }]>;
    /**
     * `false` hides the stage (`visibility: hidden`, `inert`) and tells it to pause, without
     * unmounting it: for a full-page route that covers it. A page can also set
     * `data-ca-stage="hidden"` on `<html>` (what `PageFrame mode="page"` does).
     */
    stageVisible?:  boolean;
    header?:        Snippet;
    /** Brand mark (logo) shown at the top of the Rail and in the mobile header. */
    brand?:         Snippet;
    /**
     * Makes the brand a link home: the shell wraps `brand` in one `<a>` in the Rail and one in the
     * mobile header, with a 44px hit area on a coarse pointer (an overhang, the logo keeps its size).
     * Do not put your own `<a>` inside `brand` when you set it.
     */
    brandHref?:     string;
    /** Accessible name of the brand link (`brandHref`). */
    brandLabel?:    string;
    /** Items pinned to the bottom of the Rail (avatar, notifications…) */
    railBottom?:    Snippet;
    /** Control between the brand and the modules in the Rail, e.g. a search / ⌘K trigger. */
    railTop?:       Snippet;
    /** Shows each module's label as a caption under its rail icon. */
    railLabels?:    boolean;
    /**
     * Width of the rail in px (default 52). Sets `--ca-rail-width` on the shell; the content offset,
     * `--ca-shell-inset-left` and the stage inset all follow it. Setting `--ca-rail-width` in CSS
     * (on `:root` or an ancestor) does the same, with no prop.
     */
    railWidth?:     number;
    /**
     * Draws the hairlines under the brand and above `railBottom`. `false` removes them, for a rail
     * whose design separates the groups by spacing alone.
     */
    railSeparators?: boolean;
    /**
     * Width in px from which the rail and panel show; below it the mobile header and the bottom
     * navigation take over. Unset, the switch is the static 900px media query, painted before any
     * JS. Set, the shell follows a `matchMedia` at this width and marks its root
     * `data-ca-shell="mobile|desktop"` (a media query cannot read a prop); a server-rendered page
     * shows the 900px layout until it hydrates.
     */
    mobileBreakpoint?: number;
    /**
     * Renders the header (brand, page title, `mobileHeaderActions`) in the mobile layout. `false` renders
     * none and sets `--ca-shell-inset-top: 0`: for a design that puts the page title inside the
     * page itself. Without a header the brand and `mobileHeaderActions` are not shown on mobile,
     * so keep an account entry point elsewhere (`bottomNavOverflow`).
     * A snippet replaces the header with your own: pass the opt-in `RouteHeader` for a Back button, the
     * route's title and its "+" from a `defineRoutes` registry (opt-in, so none of it weighs on the shell).
     */
    mobileHeader?:  boolean | Snippet;
    /**
     * Most tabs on the mobile bottom navigation. With more modules the first `bottomNavPrimary - 1`
     * stay and the last tab is "More", a dialog with the rest. Default 5.
     */
    bottomNavPrimary?: number;
    /**
     * Ids of the modules that are tabs on the mobile bottom navigation, in bar order. Every other
     * module goes to "More" (the tab shows only when something is left there). Replaces
     * `bottomNavPrimary`; an unknown id is skipped.
     */
    bottomNavTabs?: string[];
    /**
     * Link rows for the "More" sheet, in place of the grid of the modules that did not fit: a map of
     * the app with a title per group, internal routes (`aria-current` on the current one, `onNavigate`
     * on a click, the sheet closes) and external links. Needs `moreSheet={NavMoreSheet}`.
     */
    bottomNavGroups?: NavMoreGroup[];
    /**
     * Replaces the built-in "More" dialog with another component: pass the exported `NavMoreSheet`
     * for a full `Sheet` (swipe to dismiss, exit animation). Opt-in because `Sheet` adds about 10 kB
     * gzip to the shell; the built-in dialog is a plain native `<dialog>` and costs about 1 kB.
     */
    moreSheet?: Component<NavMoreSheetProps>;
    /** Extra content in the "More" dialog under the modules (search, account, sign out). */
    bottomNavOverflow?: Snippet;
    /**
     * Compact controls rendered at the trailing edge of the single mobile header
     * (session/workspace switcher, account menu…). In the mobile layout the desktop `header`
     * snippet is hidden, so put anything that must stay reachable here.
     */
    mobileHeaderActions?: Snippet;
    /**
     * Replaces the plain page-title text in the mobile header, e.g. a tappable session
     * title that opens a Sheet. It fills the space between the brand and `mobileHeaderActions`.
     */
    mobileTitle?: Snippet;
    /**
     * The current context of the app (the workspace, the tenant an admin acts as): the exported `ShellContext`.
     * It sits at the top of the panel and is the title of the mobile header (a `mobileTitle` wins there), so
     * one tappable control stands in both. For the rail put it in `railTop`; it shows its mark only.
     * `ShellContext`'s `elevated` draws the administrative band while the context is elevated.
     */
    context?: Snippet;
    /**
     * A notice above every page (a lost connection, an unlinked account, a plan limit): rendered at
     * the top of the content region in the page column, so it starts on the same edge as a default
     * `PageShell` title and body, and scrolls with the page (#1337).
     */
    banner?: Snippet;
    /**
     * `id` given to the content region, the target of the skip link. By default the region is the
     * page's `<main id tabindex="-1">` landmark. Pass `null` when your own
     * `<main id="main" tabindex="-1">` is the target: the region then renders as a plain `div`
     * so the page never gets two landmarks.
     */
    mainId?:        string | null;
    /**
     * Render the "Skip to content" link. Turn it off when the shell is embedded in a page
     * that already has one (a framed demo, a preview), so the page does not get two.
     */
    skipLink?:      boolean;
    /**
     * First-run mode: no rail, panel, headers or bottom navigation; the page fills the viewport, so
     * a Continue or Skip button is never under a bar. The first run belongs to the shell, not to a
     * tab. The page snippet stays mounted, so flipping this to `false` when the flow ends reveals
     * the navigation over a page that has been loading all along. Decide it with one rule (nothing
     * paired yet), derived from state, not written from the page.
     */
    fullscreen?:    boolean;
    /**
     * Below the breakpoint, show the bottom bar (default). `false` for a pushed screen (a record, a thread, an
     * editor): the bar and the space it reserved go in the same render, so a detail never shows under the tabs,
     * and the mobile header (`RouteHeader` with `onBack`) leads back. Decide it from the route, not from data:
     * `bottomNav={!routes.showsBack(pathname)}`. Desktop is unchanged.
     */
    bottomNav?:     boolean;
    children?:      Snippet;
  }

  let {
    modules: allModules,
    filterModules,
    pathname,
    onNavigate,
    onPreload,
    defaultModule = 0,
    persistPanel  = true,
    panelWidth    = PANEL_WIDTH,
    resizablePanel = false,
    collapseShortPanel = false,
    sectionsDefaultOpen = true,
    navigateOnSelect = true,
    panelForSingleItem = false,
    autoCollapseBelow,
    panelHeader,
    panelFooter,
    panelOverride = $bindable(null),
    railOverflow,
    railTooltip,
    navigation = 'rail',
    sidebarWidth = 264,
    sidebarSurface = 'inset',
    reorder,
    itemMenu,
    stage,
    stageVisible = true,
    header,
    brand,
    brandHref,
    brandLabel,
    railBottom,
    railTop,
    railLabels = false,
    railWidth,
    railSeparators = true,
    mobileBreakpoint,
    mobileHeader = true,
    bottomNavPrimary,
    bottomNavTabs,
    bottomNavGroups,
    moreSheet,
    bottomNavOverflow,
    mobileHeaderActions,
    mobileTitle,
    context,
    banner,
    mainId = 'main',
    skipLink = true,
    fullscreen = false,
    bottomNav = true,
    children,
  }: Props = $props();

  // Every index below (rail, panel, bottom nav, active module) refers to this filtered list.
  let modules = $derived(filterModules ? allModules.filter(filterModules) : allModules);

  // `persistPanel` reads on the client only. The server renders the defaults and `shellScript`
  // sets `data-ca-panel` / `data-ca-module` on <html> before paint, so the stored layout shows
  // without waiting for hydration.
  // svelte-ignore state_referenced_locally
  const stored = persistPanel ? readShellState() : null;

  // Lets Panel and SectionGroup know they should keep their scroll / open state.
  setContext('appshell-persist', {
    get enabled() { return persistPanel; },
  });

  // The URL decides the module when it matches one; otherwise the last stored module, then `defaultModule`.
  function resolveModule(path: string): number {
    const hit = matchModuleIndex(modules, path);
    if (hit >= 0) return hit;
    const saved = modules.findIndex((m) => m.id === stored?.module);
    return saved >= 0 ? saved : Math.max(0, Math.min(defaultModule, modules.length - 1));
  }

  // `autoCollapseBelow` decides the session's first state only; the stored preference is left alone.
  // svelte-ignore state_referenced_locally
  let panelOpen = $state(autoCollapseBelow && typeof innerWidth === 'number' && innerWidth < autoCollapseBelow ? false : (stored?.panel ?? true));

  // The width the user dragged to wins over the `panelWidth` default, and only for a resizable
  // panel: on a fixed one the prop is the contract, whatever an earlier version stored.
  // svelte-ignore state_referenced_locally
  let dragged = $state<number | null>(resizablePanel && stored?.panelWidth !== undefined ? clampPanelWidth(stored.panelWidth) : null);
  // The sidebar is the rail plus this much: collapsing it to the rail is the same spring as closing the panel.
  const railPx = $derived(railWidth ?? 52);
  let width = $derived(
    navigation === 'sidebar'
      ? Math.max(0, sidebarWidth - railPx)
      : resizablePanel && dragged !== null ? dragged : clampPanelWidth(panelWidth)
  );
  // While the pointer holds the edge the panel is exactly where the pointer is: no spring in between.
  let resizing = $state(false);
  // svelte-ignore state_referenced_locally
  let selectedIndex = $state(resolveModule(pathname));

  let activeModuleIndex = $derived(resolveModule(pathname));
  $effect(() => { selectedIndex = activeModuleIndex; });

  // Current page title for MobileHeader: active item label, fallback to module label
  let pageTitle = $derived.by(() => {
    const mod = modules[activeModuleIndex];
    if (!mod) return '';
    return findActiveItem(mod.items, pathname)?.label ?? mod.fullLabel ?? mod.label;
  });

  function setPanelOpen(v: boolean) {
    panelOpen = v;
    if (persistPanel) writeShellState({ panel: v });
  }

  // A panel listing a single destination only repeats the rail icon and the
  // page title, so it is skipped for modules with fewer than two leaves
  // (fewer than three with `collapseShortPanel`).
  function hasChoices(mod: NavModule | undefined): boolean {
    if (!mod) return false;
    let leaves = 0;
    for (const entry of mod.items) leaves += isNavSection(entry) ? entry.items.length : 1;
    return leaves > (collapseShortPanel ? 2 : 1) || (panelForSingleItem && leaves === 1);
  }
  let panelVisible = $derived(
    navigation === 'sidebar' ? panelOpen : (panelOpen && hasChoices(modules[selectedIndex])) || !!panelOverride
  );
  // `[` opens and closes the sidebar, as in most desktop apps with one (only in that mode: the rail's panel
  // keeps its own controls, and an app that never asked for the key does not get it).
  $effect(() => {
    if (navigation !== 'sidebar') return;
    return registerHotkey({ keys: '[', description: 'Toggle the sidebar', handler: () => setPanelOpen(!panelOpen) });
  });

  // One spring drives the panel width and the main margin so they stay in lock-step.
  // precision 0.5px: a layout pixel is the smallest visible step, and the Spring snaps to
  // the exact target once within it, so the offset settles on an integer (252, not 251.984).
  // It starts AT the target (no open animation on load): a reload must not replay the slide.
  // svelte-ignore state_referenced_locally
  const panelW = new Spring(panelVisible ? width : 0, { stiffness: 0.22, damping: 0.88, precision: 0.5 });
  $effect(() => {
    // Reduced motion and a held drag edge: jump straight to the target, no frames in between.
    panelW.set(panelVisible ? width : 0, { instant: reducedMotion.value || resizing });
  });

  function resizeTo(next: number) {
    dragged = next;
  }
  function commitWidth(next: number) {
    dragged = next;
    if (persistPanel) writeShellState({ panelWidth: next });
  }

  // Keep <html data-ca-*> in step with the live state so CSS and the next page load agree, and persist the
  // selected module whenever the URL moves it (a link, back/forward), not only Rail clicks.
  $effect(() => {
    if (!persistPanel) return;
    const root = document.documentElement;
    root.setAttribute('data-ca-panel', panelOpen ? 'open' : 'closed');
    const id = modules[selectedIndex]?.id;
    // The inline script wrote the stored module without knowing this shell's modules: keep it only
    // when it is one of them (`id` is the module that is live now).
    if (id) {
      root.setAttribute('data-ca-module', id);
      writeShellState({ module: id });
    } else root.removeAttribute('data-ca-module');
    root.setAttribute('data-ca-hydrated', '');
    return () => root.removeAttribute('data-ca-hydrated');
  });

  // `mobileBreakpoint` (#1172): a media query cannot read a prop, so the shell matches the width
  // itself and the CSS keys on `data-ca-shell`. Unset, or before the first measure (the server render),
  // there is no attribute and the static 900px query decides, exactly as before.
  let shellMode = $state<'mobile' | 'desktop'>();
  $effect(() => {
    shellMode = undefined;
    if (mobileBreakpoint === undefined) return;
    // The same `- 0.02` as the 899.98px query: the breakpoint itself is desktop.
    const mq = matchMedia(`(max-width: ${mobileBreakpoint - 0.02}px)`);
    const sync = () => (shellMode = mq.matches ? 'mobile' : 'desktop');
    sync();
    mq.onchange = sync;
    return () => (mq.onchange = null);
  });

  // What the shell chrome covers, for anything laid out over or behind the content (a map's padding,
  // a floating panel): rail + panel on desktop; 0 in the mobile layout, where the CSS takes over top/bottom.
  // The rail part is the CSS token, not a JS number, so it follows `railWidth` and any override of
  // `--ca-rail-width` (also one set after mount) without a measurement.
  let insetLeft = $derived(`calc(var(--ca-rail-width) + ${panelW.current}px)`);

  // A page outside the component (PageFrame mode="page") can hide the stage through <html>.
  let htmlHidden = $state(false);
  $effect(() => {
    if (!stage) return;
    const root = document.documentElement;
    const read = () => (htmlHidden = root.getAttribute('data-ca-stage') === 'hidden');
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ['data-ca-stage'] });
    return () => mo.disconnect();
  });
  let stageHidden = $derived(!stageVisible || htmlHidden);

  setContext<NavExtras>('appshell-nav-extras', {
    get reorder()  { return reorder; },
    get itemMenu() { return itemMenu; },
  });

  setContext('appshell', {
    get panelOpen()  { return panelVisible; },
    get pathname()   { return pathname; },
    setPanelOpen,
    togglePanel: () => setPanelOpen(!panelOpen),
    navigate: (path: string) => onNavigate?.(path),
  });
  // Dev only: an interactive `brand` under the touch target on a coarse pointer (set `brandHref` instead).
  $effect(() => {
    if (brandHref || !brand) return;
    warnSmallBrand(document.querySelectorAll('.ca-rail__logo, .ca-mobile-header__leading'));
  });
  const linkedBrand = $derived(brandHref && brand ? linkedBrandView : brand);
</script>

{#snippet defaultMobileHeader()}
  <MobileHeader leading={linkedBrand} title={pageTitle} titleSlot={mobileTitle ?? context} trailing={mobileHeaderActions} />
{/snippet}

{#snippet linkedBrandView()}
  <ShellBrand href={brandHref ?? '/'} label={brandLabel}>{@render brand?.()}</ShellBrand>
{/snippet}

<!--
  Sidebar is fixed-position; main content shifts right via margin-left.
  Panel spring drives both the panel width and the main margin so they
  stay in sync without layout shifts.
-->
{#if skipLink}
  <SkipLink href="#{mainId ?? 'main'}" />
{/if}
<div
  class="ca-shell"
  class:ca-shell--stage={!!stage}
  class:ca-shell--no-mobile-header={!mobileHeader}
  class:ca-shell--fullscreen={fullscreen}
  class:ca-shell--no-bottom-nav={!bottomNav}
  data-ca-nav={navigation}
  data-ca-surface={navigation === 'sidebar' ? sidebarSurface : undefined}
  data-ca-shell={shellMode}
  style="--ca-shell-inset-left: {insetLeft}{railWidth !== undefined ? `; --ca-rail-width: ${railWidth}px` : ''}"
>
  {#if !fullscreen}
  <!-- Desktop only sidebar -->
  <div class="ca-sidebar">
    {#if navigation === 'sidebar'}
    <SidebarNav
      {modules}
      activeIndex={activeModuleIndex}
      {pathname}
      open={panelOpen}
      extra={panelW.current}
      onToggle={() => setPanelOpen(!panelOpen)}
      {onNavigate}
      brand={linkedBrand}
      top={railTop}
      bottom={railBottom}
      persist={persistPanel}
      {sectionsDefaultOpen}
      tooltip={railTooltip}
      overflow={railOverflow}
    />
    {:else}
    <Rail
      {modules}
      activeIndex={selectedIndex}
      brand={linkedBrand}
      top={railTop}
      labels={railLabels}
      separators={railSeparators}
      bottom={railBottom}
      overflow={railOverflow}
      tooltip={railTooltip}
      onSelect={(i) => {
        panelOverride = null;
        if (i !== selectedIndex) {
          selectedIndex = i;
          if (persistPanel) writeShellState({ module: modules[i].id });
          if (navigateOnSelect || !hasChoices(modules[i])) onNavigate?.(firstModulePath(modules[i]));
        }
        if (!panelOpen) setPanelOpen(true);
      }}
    />
    <Panel
      {modules}
      {pathname}
      activeModuleIndex={selectedIndex}
      show={panelVisible}
      panelW={panelW.current}
      resizable={resizablePanel}
      width={width}
      onResize={resizeTo}
      onCommit={commitWidth}
      onResizing={(v) => (resizing = v)}
      {sectionsDefaultOpen}
      {context}
      header={panelHeader}
      footer={panelFooter}
      override={panelOverride}
      onCloseOverride={() => (panelOverride = null)}
    />
    {/if}
  </div>
  {/if}
  {#if persistPanel}{@html shellScript(resizablePanel, autoCollapseBelow)}{/if}

  <!-- Main area -->
  <div
    class="ca-main"
    style="--ca-main-ml: calc(var(--ca-rail-width) + {panelW.current}px)"
  >
    <!-- Desktop header, only rendered when header snippet is provided -->
    {#if !fullscreen}
      {#if header}
        <div class="ca-shell__desktop-header">
          {@render header()}
        </div>
      {/if}
      <!-- Mobile header -->
      {#if mobileHeader}
        <div class="ca-shell__mobile-header">
          {@render (mobileHeader === true ? defaultMobileHeader : mobileHeader)()}
        </div>
      {/if}
    {/if}
    <div class="ca-shell__body">
    {#if stage}
      <!-- Rendered once: it sits outside the content block, so a route change never remounts it.
           inert while hidden: no focus, no clicks, not in the a11y tree. -->
      <div class="ca-shell__stage" class:ca-shell__stage--hidden={stageHidden} inert={stageHidden || undefined}>
        {@render stage({ hidden: stageHidden })}
      </div>
    {/if}
    <!-- Page content. Default: the <main> landmark and skip target (focus is programmatic only).
         mainId={null}: a plain div, the page owns <main>. -->
    {#snippet content()}
      {#if banner}<div class="ca-shell__banner">{@render banner()}</div>{/if}
      {@render children?.()}
    {/snippet}
    {#if mainId}
      <main class="ca-shell__content" id={mainId} tabindex="-1">
        {@render content()}
      </main>
    {:else}
      <div class="ca-shell__content">
        {@render content()}
      </div>
    {/if}
    </div>
  </div>

  <!-- Mobile bottom nav -->
  {#if !fullscreen && bottomNav}
  <BottomNav
    {modules}
    primary={bottomNavPrimary}
    tabs={bottomNavTabs}
    groups={bottomNavGroups}
    activeHref={pathname}
    {onNavigate}
    {onPreload}
    {moreSheet}
    overflow={bottomNavOverflow}
    activeIndex={selectedIndex}
    onSelect={(i) => {
      selectedIndex = i;
      onNavigate?.(firstModulePath(modules[i]));
    }}
  />
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-shell {
      /* The space the shell chrome takes on each side of the content region. Desktop: the rail and
         panel (left, inline style: it follows the spring) and the optional header (top).
         Below 900px: the mobile header (top) and the bottom nav + home-indicator inset (bottom). */
      --ca-shell-inset-top: 0px;
      --ca-shell-inset-right: 0px;
      --ca-shell-inset-bottom: 0px;
      display: block;
      height: var(--ca-vh);
      overflow: hidden;
      background: transparent;
    }

    .ca-sidebar {
      position: fixed;
      top: 0;
      bottom: 0;
      left: 0;
      z-index: var(--ca-z-nav);
      display: flex;
      flex-direction: row;
    }

    .ca-main {
      height: var(--ca-vh);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      margin-left: var(--ca-main-ml, 0);
    }

    /*
     * Before hydration the server markup is the default (panel open). `shellScript` sets
     * data-ca-panel on <html> from the stored state, so a stored-closed panel is laid out closed
     * from the first paint. `data-ca-hydrated` (set once the shell is live) hands control back
     * to the spring.
     */
    :global(html[data-ca-panel='closed']:not([data-ca-hydrated])) .ca-main {
      margin-left: var(--ca-rail-width) !important;
    }
    :global(html[data-ca-panel='closed']:not([data-ca-hydrated])) :global(.ca-panel) {
      display: none;
    }
    /*
     * A resized panel: the server renders the `panelWidth` default and `shellScript` puts the stored
     * width in --ca-panel-w-stored on <html>, so the panel and the offset paint at it from the first frame.
     */
    :global(html[style*='--ca-panel-w-stored']:not([data-ca-panel='closed']):not([data-ca-hydrated])) .ca-main {
      margin-left: calc(var(--ca-rail-width) + var(--ca-panel-w-stored)) !important;
    }
    :global(html[style*='--ca-panel-w-stored']:not([data-ca-hydrated])) :global(.ca-panel) {
      width: var(--ca-panel-w-stored) !important;
    }

    .ca-shell__desktop-header {
      display: block;
    }

    /* Top navigation (`navigation="top"`): no rail or panel, so nothing offsets the content from the left, and the bar is
       the top inset on desktop. Before the media blocks: the mobile layout sets its own insets after it.
       `html` raises it above the pre-hydration panel rules. */
    .ca-shell[data-ca-nav='top'] {
      --ca-shell-inset-left: 0px !important;
      --ca-shell-inset-top: var(--ca-header-height);
    }
    :global(html) .ca-shell[data-ca-nav='top'] .ca-main {
      margin-left: 0 !important;
    }
    .ca-shell[data-ca-nav='top'] .ca-sidebar {
      display: none;
    }

    /* `navigation="sidebar"`: how the content sits beside the sidebar (desktop only; the mobile layout ignores it).
       inset: the window wears the sidebar's colour and the content is its own raised sheet, inset by one step.
       floating: the sidebar is a card off the window edges; the content keeps the page plane. */
    @media (min-width: 900px) {
      .ca-shell:where(:not([data-ca-shell='mobile']))[data-ca-surface='inset'] {
        --ca-sidenav-edge: transparent;
        --ca-shell-inset-top: var(--ca-space-2);
        --ca-shell-inset-right: var(--ca-space-2);
        --ca-shell-inset-bottom: var(--ca-space-2);
        background: var(--ca-sidenav-bg, var(--ca-chrome-surface, var(--ca-surface-raised)));
      }
      .ca-shell:where(:not([data-ca-shell='mobile']))[data-ca-surface='inset'] .ca-main {
        box-sizing: border-box;
        padding: var(--ca-space-2) var(--ca-space-2) var(--ca-space-2) 0;
      }
      .ca-shell:where(:not([data-ca-shell='mobile']))[data-ca-surface='inset'] .ca-shell__body {
        overflow: hidden;
        border-radius: var(--ca-radius-lg);
        background: var(--ca-surface-base);
        box-shadow:
          0 0 0 var(--ca-border-width) var(--ca-outline-subtle),
          var(--ca-shadow-sm);
      }
      .ca-shell:where(:not([data-ca-shell='mobile']))[data-ca-surface='floating'] .ca-sidebar {
        inset: var(--ca-space-2) auto var(--ca-space-2) var(--ca-space-2);
        overflow: hidden;
        border-radius: var(--ca-radius-lg);
        box-shadow:
          0 0 0 var(--ca-border-width) var(--ca-outline-subtle),
          var(--ca-shadow-lg);
      }
      .ca-shell:where(:not([data-ca-shell='mobile']))[data-ca-surface='floating'] {
        --ca-sidenav-edge: transparent;
      }
      .ca-shell:where(:not([data-ca-shell='mobile']))[data-ca-surface='floating'] .ca-main {
        margin-left: calc(var(--ca-main-ml, 0px) + var(--ca-space-2) * 2);
      }
    }

    .ca-shell__mobile-header {
      display: none !important;
    }

    /* Holds the stage and the content; takes the flex slot the content used to own. */
    .ca-shell__body {
      position: relative;
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    /* The stage fills the body (so it already stops at the rail, under the headers and above the
       bottom nav: --ca-main-ml and the main padding are the insets). */
    .ca-shell__stage {
      position: absolute;
      inset: 0;
      z-index: 0;
      overflow: hidden;
    }
    .ca-shell__stage--hidden {
      visibility: hidden;
    }

    /* With a stage the content floats over it: the region is click-through, panels opt back in. */
    .ca-shell--stage .ca-shell__content {
      position: relative;
      z-index: 1;
      pointer-events: none;
    }
    .ca-shell--stage :global(.ca-stage-panel) {
      pointer-events: auto;
    }

    .ca-shell__content {
      flex: 1;
      min-height: 0;
      /* Contains absolutely positioned descendants (a visually hidden label, a native checkbox), which
         would otherwise use the initial containing block and add a second, document-level scrollbar. */
      position: relative;
      /* AppList/AppForm use flex:1 here: overflow:hidden to contain their scroll */
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    /* A PageShell is the centred column; the full-width region scrolls, so the scrollbar sits at the
       window edge instead of beside the content (#673). Pages that fill the region themselves (AppList,
       AppForm, AppSettings) keep overflow:hidden. */
    .ca-shell__content:has(> :global(.ca-page-shell)) { overflow-y: auto; }
    .ca-shell__content > :global(.ca-page-shell) { flex: 1 0 auto; overflow: visible; }
    /* The banner sits in the PageShell column: same cap and gutter, so it shares the title's edge. */
    .ca-shell__banner {
      flex: none;
      width: 100%;
      max-width: var(--ca-page-max, calc(var(--ca-space-unit) * 320));
      margin-inline: auto;
      padding: var(--ca-page-pt) var(--ca-page-px) 0;
      box-sizing: border-box;
    }
    @media (max-width: 599.98px) {
      .ca-shell__banner { padding-inline: var(--ca-page-px-sm); }
    }

    /*
     * The mobile layout: no sidebar, the mobile header and the bottom nav, the insets on top and
     * bottom. Without `mobileBreakpoint` the static 900px query decides, so the server markup paints
     * it with no JS. With it the shell sets data-ca-shell from its own matchMedia (a media query
     * cannot read a prop): the query steps aside and the attribute block below repeats it. Keep the
     * two blocks in step. `:where()` adds no specificity, so the default rules compete as before.
     */
    @media (max-width: 899.98px) {
      .ca-shell:where(:not([data-ca-shell])) {
        --ca-shell-inset-left: 0px !important;
        --ca-shell-inset-top: calc(var(--ca-space-12) + var(--ca-safe-top));
        --ca-shell-inset-bottom: var(--ca-inset-bottom, calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom)));
      }

      .ca-shell--no-mobile-header:where(:not([data-ca-shell])) {
        --ca-shell-inset-top: 0px;
      }

      .ca-shell:where(:not([data-ca-shell])) .ca-sidebar {
        display: none;
      }

      .ca-shell:where(:not([data-ca-shell])) .ca-main {
        margin-left: 0 !important;
        /* Bottom nav is fixed: reserve what it covers (its measured size, home-indicator inset included). */
        padding-bottom: var(--ca-inset-bottom, calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom)));
      }

      .ca-shell:where(:not([data-ca-shell])) .ca-shell__desktop-header {
        display: none !important;
      }

      .ca-shell:where(:not([data-ca-shell])) .ca-shell__mobile-header {
        display: flex !important;
      }
    }

    /* `mobileBreakpoint` set: the same layout, keyed on the width the shell measured (#1172). */
    .ca-shell[data-ca-shell='mobile'] {
      --ca-shell-inset-left: 0px !important;
      --ca-shell-inset-top: calc(var(--ca-space-12) + var(--ca-safe-top));
      --ca-shell-inset-bottom: var(--ca-inset-bottom, calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom)));
    }

    .ca-shell--no-mobile-header[data-ca-shell='mobile'] {
      --ca-shell-inset-top: 0px;
    }

    .ca-shell[data-ca-shell='mobile'] .ca-sidebar {
      display: none;
    }

    .ca-shell[data-ca-shell='mobile'] .ca-main {
      margin-left: 0 !important;
      padding-bottom: var(--ca-inset-bottom, calc(var(--ca-bottom-nav-h) + var(--ca-safe-bottom)));
    }

    .ca-shell[data-ca-shell='mobile'] .ca-shell__desktop-header {
      display: none !important;
    }

    .ca-shell[data-ca-shell='mobile'] .ca-shell__mobile-header {
      display: flex !important;
    }
    /* No bottom bar (a pushed screen): nothing reserves its space. */
    .ca-shell.ca-shell--no-bottom-nav {
      --ca-bottom-nav-h: 0px;
    }

    /* First run (#1330): the chrome is not rendered, so nothing reserves its space. Last in the sheet so it
       beats the desktop and mobile shell rules by order; only margin-left needs !important, against the
       pre-hydration panel rules above. */
    .ca-shell.ca-shell--fullscreen {
      --ca-shell-inset-top: 0px;
      --ca-shell-inset-bottom: 0px;
    }
    .ca-shell.ca-shell--fullscreen .ca-main {
      margin-left: 0 !important;
      padding-bottom: 0;
    }
}
</style>
