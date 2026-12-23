<script lang="ts">
  import './app-shell.css';
  import { setContext, type Component, type Snippet } from 'svelte';
  import { Spring } from 'svelte/motion';
  import { reducedMotion } from '../../stores/reduced-motion.svelte.js';
  import type { Navigate, NavExtras, NavModule, NavMoreGroup, NavMoreSheetProps, PanelOverride, PanelSlotContext, RailMoreProps, RailTooltipProps, SidebarNavProps } from './types.js';
  import { clampPanelWidth, firstModulePath, matchModuleIndex, PANEL_WIDTH } from './types.js';
  import { findActiveItem, leafCount } from './nav-tree.js';
  import { readShellState, shellScript, writeShellState } from './shell-state.js';
  import { ShellHeader } from './shell-header.svelte.js';
  import { PageStage } from './shell-stage.svelte.js';
  import { ShellMode } from './shell-mode.svelte.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import ShellBrand from './ShellBrand.svelte';
  import type { ShellSlot } from './shell-slot.js';
  import { warnSmallBrand } from '../../utils/warn-small-brand.js';
  import Rail from './Rail.svelte';
  import Panel from './Panel.svelte';
  import MobileHeader from './MobileHeader.svelte';
  import BottomNav from './BottomNav.svelte';
  import SkipLink from '../SkipLink/SkipLink.svelte';

  interface Props {
    /** The destinations. A `pathname` that no module matches lights no tab and no sidebar item, and the page keeps its own visible title on a phone; the rail still shows a panel (the last module, then `defaultModule`). */
    modules:        NavModule[];
    /**
     * Hides modules the current user may not see (role, plan, feature flag). Rail, panel, bottom
     * navigation and the active-module logic all work on the filtered list, so indexes never point
     * at a hidden module. Return `true` to keep a module.
     */
    filterModules?: (module: NavModule) => boolean;
    pathname:       string;
    /** The router, `(path, via: "tab" | "link")`: every internal link of the shell on a plain click; unset, links are native. */
    onNavigate?:    Navigate;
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
     * Open state of the panel (of the sidebar with `SidebarNav`), for a button or shortcut of the app's own:
     * `bind:panelOpen`. A value you pass wins over the stored one; unset, the shell keeps it (`persistPanel`).
     */
    panelOpen?: boolean;
    /** The shell opened or closed the panel (rail click, `SiteHeader`, `[`). */
    onPanelOpenChange?: (open: boolean) => void;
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
     * - `SidebarNav` (from `@codeatlasdev/ui/shell/sidebar`): one column listing every module as a group with its
     *   pages; it collapses to the rail (button or `[`) and the choice is kept with `persistPanel`. `sidebarWidth`
     *   sets its width and `sidebarSurface` how the content sits beside it. A component, not a string, so an app on
     *   the rail never bundles it.
     * - `'top'`: a horizontal bar: put the exported `TopNav` (with the same `modules`) in `header`. The bar's
     *   height is the content's top inset (`--ca-shell-inset-top`) and nothing offsets the content from the left.
     */
    navigation?: 'rail' | 'top' | Component<SidebarNavProps>;
    /**
     * What scrolls. `'shell'` (default): the shell is the viewport's height and the content region scrolls, so `AppList`,
     * `AppForm` and `AppSettings` can fill it. `'document'`: the page scrolls the document (window scroll restoration,
     * `scroll-padding-top`), the headers stick to the top and the shell sets `--ca-sticky-top` to its top inset for the
     * page's own sticky heads; for `PageShell` pages. #1818
     */
    scroll?: 'shell' | 'document';
    /** With a sidebar (`navigation={SidebarNav}`): its width when open, in px. Default 264. */
    sidebarWidth?: number;
    /**
     * With a sidebar (`navigation={SidebarNav}`): `'inset'` (default) lays the content on its own raised sheet inset from the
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
    /** Logo at the top of the rail or the sidebar and in the mobile header. It gets `{ collapsed }`, true in the 52px rail and beside the page title on a phone: draw the mark only there. */
    brand?:         Snippet<[ShellSlot]>;
    /**
     * Makes the brand a link home: the shell wraps `brand` in one `<a>` in the Rail and one in the
     * mobile header, with a 44px hit area on a coarse pointer (an overhang, the logo keeps its size).
     * Do not put your own `<a>` inside `brand` when you set it.
     */
    brandHref?:     string;
    /** Accessible name of the brand link (`brandHref`). */
    brandLabel?:    string;
    /** Items pinned to the bottom of the rail or the sidebar (avatar, notifications…). Gets `{ collapsed }`. */
    railBottom?:    Snippet<[ShellSlot]>;
    /** Control between the brand and the modules, e.g. `CommandPaletteTrigger` (its icon only in the rail). Gets `{ collapsed }`. */
    railTop?:       Snippet<[ShellSlot]>;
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
    /** The mark of the current tab of the bottom navigation: `BottomNav`'s `indicator`. @default 'line' */
    bottomNavIndicator?: 'line' | 'pill';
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
     * It sits at the top of the panel or the sidebar (only its mark in a collapsed one) and, on phones, at the end
     * of the mobile header as a compact control: the page stays the header's title. For the rail put it in
     * `railTop`; it shows its mark only. `ShellContext`'s `elevated` draws the administrative band while elevated.
     */
    context?: Snippet<[ShellSlot]>;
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
    panelOpen = $bindable(),
    onPanelOpenChange,
    railOverflow,
    railTooltip,
    navigation = 'rail',
    scroll = 'shell',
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
    bottomNavPrimary, bottomNavTabs, bottomNavIndicator, bottomNavGroups,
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
  panelOpen ??= autoCollapseBelow && typeof innerWidth === 'number' && innerWidth < autoCollapseBelow ? false : (stored?.panel ?? true);

  // The width the user dragged to wins over the `panelWidth` default, and only for a resizable
  // panel: on a fixed one the prop is the contract, whatever an earlier version stored.
  // svelte-ignore state_referenced_locally
  let dragged = $state<number | null>(resizablePanel && stored?.panelWidth !== undefined ? clampPanelWidth(stored.panelWidth) : null);
  // The sidebar is the rail plus this much: collapsing it to the rail is the same spring as closing the panel.
  const railPx = $derived(railWidth ?? 52);
  // A component in `navigation` is the sidebar; the strings are the built-in layouts.
  const Sidebar = $derived(typeof navigation === 'function' ? navigation : null);
  const navMode = $derived(Sidebar ? 'sidebar' : (navigation as 'rail' | 'top'));
  let width = $derived(
    navMode === 'sidebar'
      ? Math.max(0, sidebarWidth - railPx)
      : resizablePanel && dragged !== null ? dragged : clampPanelWidth(panelWidth)
  );
  // While the pointer holds the edge the panel is exactly where the pointer is: no spring in between.
  let resizing = $state(false);
  // svelte-ignore state_referenced_locally
  let selectedIndex = $state(resolveModule(pathname));

  let activeModuleIndex = $derived(resolveModule(pathname));
  // What the URL alone says, -1 when no module matches it. A tab writes it before the route arrives.
  let routeIndex = $derived(matchModuleIndex(modules, pathname));
  $effect(() => { selectedIndex = activeModuleIndex; });

  // Current page title for MobileHeader: active item label, fallback to module label
  let pageTitle = $derived.by(() => {
    const mod = modules[routeIndex];
    if (!mod) return '';
    return findActiveItem(mod.items, pathname)?.label ?? mod.fullLabel ?? mod.label;
  });

  function setPanelOpen(v: boolean) {
    if (v === panelOpen) return;
    panelOpen = v;
    if (persistPanel) writeShellState({ panel: v });
    onPanelOpenChange?.(v);
  }

  // A panel listing a single destination only repeats the rail icon and the
  // page title, so it is skipped for modules with fewer than two leaves
  // (fewer than three with `collapseShortPanel`).
  function hasChoices(mod: NavModule | undefined): boolean {
    const leaves = mod ? leafCount(mod) : 0;
    return leaves > (collapseShortPanel ? 2 : 1) || (panelForSingleItem && leaves === 1);
  }
  let panelVisible = $derived(
    navMode === 'sidebar' ? panelOpen : (panelOpen && hasChoices(modules[selectedIndex])) || !!panelOverride
  );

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

  const shellMode = new ShellMode(() => mobileBreakpoint);
  const shellHeader = new ShellHeader();
  // Its own scroller in the document: the headers are sticky bars there, and the page's scroll padding clears them.
  const stickyHeader = $derived(scroll === 'document' && fixedBar('top', { reserve: false }));

  // What the shell covers at the start, for a map or a floating panel; 0 in the mobile layout (CSS). The rail part is
  // the token, not a number, so it follows `railWidth` and any later override of `--ca-rail-width`.
  let insetLeft = $derived(`calc(var(--ca-rail-width) + ${panelW.current}px)`);

  const pageStage = new PageStage(() => !!stage);
  let stageHidden = $derived(!stageVisible || pageStage.hidden);

  setContext<NavExtras>('appshell-nav-extras', { get reorder() { return reorder; }, get itemMenu() { return itemMenu; } });

  setContext('appshell', {
    get panelOpen()  { return panelVisible; },
    get pathname()   { return pathname; },
    setPanelOpen,
    togglePanel: () => setPanelOpen(!panelOpen),
    get navigate()   { return onNavigate; }, get layout() { return shellMode.current; },
    get barTitle()   { return mobileHeader === true && !mobileTitle ? pageTitle : undefined; },
  });
  // Dev only: an interactive `brand` under the touch target on a coarse pointer (set `brandHref` instead).
  $effect(() => {
    if (brandHref || !brand) return;
    warnSmallBrand(document.querySelectorAll('.ca-rail__logo, .ca-mobile-header__leading'));
  });
  const linkedBrand = $derived(brandHref && brand ? linkedBrandView : brand);
</script>

{#snippet defaultMobileHeader()}
  <MobileHeader leading={linkedBrand} title={pageTitle} titleSlot={mobileTitle} {context} trailing={mobileHeaderActions} />
{/snippet}

{#snippet linkedBrandView(slot: ShellSlot)}
  <ShellBrand href={brandHref ?? '/'} label={brandLabel}>{@render brand?.(slot)}</ShellBrand>
{/snippet}
<!-- For a sidebar of the app's own that renders a slot with no argument. -->
{#snippet sideBrand(slot: ShellSlot = { collapsed: !panelOpen })}{@render linkedBrand?.(slot)}{/snippet}
{#snippet sideContext(slot: ShellSlot = { collapsed: !panelOpen })}{@render context?.(slot)}{/snippet}
{#snippet sideTop(slot: ShellSlot = { collapsed: !panelOpen })}{@render railTop?.(slot)}{/snippet}
{#snippet sideBottom(slot: ShellSlot = { collapsed: !panelOpen })}{@render railBottom?.(slot)}{/snippet}

<!--
  Sidebar is fixed-position; main content shifts right via margin-left.
  Panel spring drives both the panel width and the main margin so they
  stay in sync without layout shifts.
-->
{#if skipLink}
  <SkipLink href="#{mainId ?? 'main'}" />
{/if}
<div
  class={['ca-shell', {
    'ca-shell--stage': !!stage, 'ca-shell--no-mobile-header': !mobileHeader,
    'ca-shell--fullscreen': fullscreen, 'ca-shell--no-bottom-nav': !bottomNav,
  }]}
  data-ca-nav={navMode}
  data-ca-surface={navMode === 'sidebar' ? sidebarSurface : undefined}
  data-ca-shell={shellMode.current}
  data-ca-scroll={scroll === 'document' ? 'document' : undefined}
  style="--ca-shell-inset-left: {insetLeft}{railWidth !== undefined ? `; --ca-rail-width: ${railWidth}px` : ''}{Sidebar ? `; --ca-sidenav-width: ${sidebarWidth}px` : ''}{shellHeader.height !== undefined ? `; --ca-shell-header-h: ${shellHeader.height}px` : ''}"
>
  {#if !fullscreen}
  <!-- Desktop only sidebar -->
  <div class="ca-sidebar">
    {#if Sidebar}
    <Sidebar
      {modules}
      activeIndex={routeIndex}
      {pathname}
      open={panelOpen}
      extra={panelW.current}
      onToggle={() => setPanelOpen(!panelOpen)}
      {onNavigate}
      brand={brand && sideBrand}
      context={context && sideContext}
      top={railTop && sideTop}
      bottom={railBottom && sideBottom}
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
          if (navigateOnSelect || !hasChoices(modules[i])) onNavigate?.(firstModulePath(modules[i]), 'tab');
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
      onResize={(next) => (dragged = next)}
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
  {#if persistPanel}<!-- svelte-ignore hydration_html_changed -->{@html shellScript(resizablePanel, autoCollapseBelow)}{/if}

  <!-- Main area -->
  <div
    class="ca-main"
    style="--ca-main-ml: calc(var(--ca-rail-width) + {panelW.current}px)"
  >
    <!-- Desktop header, only rendered when header snippet is provided -->
    {#if !fullscreen}
      {#if header}
        <div class="ca-shell__desktop-header" {@attach shellHeader.watch} {@attach stickyHeader}>
          {@render header()}
        </div>
      {/if}
      <!-- Mobile header -->
      {#if mobileHeader}
        <div class="ca-shell__mobile-header" {@attach shellHeader.watch} {@attach stickyHeader}>
          {@render (mobileHeader === true ? defaultMobileHeader : mobileHeader)()}
        </div>
      {/if}
    {/if}
    <div class="ca-shell__body">
    {#if stage}
      <!-- Rendered once: it sits outside the content block, so a route change never remounts it.
           inert while hidden: no focus, no clicks, not in the a11y tree. -->
      <div class={['ca-shell__stage', { 'ca-shell__stage--hidden': stageHidden }]} inert={stageHidden || undefined}>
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
    tabs={bottomNavTabs} indicator={bottomNavIndicator}
    groups={bottomNavGroups}
    activeHref={pathname}
    {onNavigate}
    {onPreload}
    {moreSheet}
    overflow={bottomNavOverflow}
    activeIndex={routeIndex}
    onSelect={(i) => {
      selectedIndex = routeIndex = i;
      onNavigate?.(firstModulePath(modules[i]), 'tab');
    }}
  />
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Rules that target a class another component owns (Panel, PageShell) or an app hook (`.ca-stage-panel`):
       `:global()` keeps them out of this component's override surface. The rest of the shell is in app-shell.css. */
    :global(html[data-ca-panel='closed']:not([data-ca-hydrated])) :global(.ca-panel) {
      display: none;
    }
    :global(html[style*='--ca-panel-w-stored']:not([data-ca-hydrated])) :global(.ca-panel) {
      width: var(--ca-panel-w-stored) !important;
    }
    .ca-shell--stage :global(.ca-stage-panel) {
      pointer-events: auto;
    }
    .ca-shell:not([data-ca-scroll='document']) .ca-shell__content:has(> :global(.ca-page-shell)) { overflow-y: auto; }
    .ca-shell__content > :global(.ca-page-shell) { flex: 1 0 auto; overflow: visible; }
}
</style>
