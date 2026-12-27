<script lang="ts">
  import '../layer-text.css';
  // Opt-in: with `navigation="top"` on AppShellLayout, put this in its `header`. A horizontal bar of module links
  // in place of the rail and panel (brand at the start, `actions` at the end). Modules that do not fit go to a trailing "More"
  // menu; the current one never does. Below the shell's mobile breakpoint the shell shows the mobile header
  // and the bottom navigation, as with the rail. Shells that do not import it keep all of this out of their bundle.
  import './top-nav.css';
  import { Ellipsis } from '@lucide/svelte';
  import { getContext, onMount, tick } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { shellBar } from '../../i18n/groups/shellBar.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import { roving } from './rail-keys.js';
  import { readRuler, splitTopNav } from './top-split.js';
  import type { Snippet } from 'svelte';
  import { isPlainClick, routeLink } from '../../utils/route-link.js';
  import { capCount } from './count.js';
  import { firstModulePath, hasModuleBadge, matchModuleIndex, moduleName, type Navigate, type NavModule, type SidebarState } from './types.js';
  const t = useMessages(appShell);
  const tb = useMessages(shellBar);

  interface Props {
    /** The modules of the shell (the same list you give `AppShellLayout`, filtered the same way). Not read with `children`. */
    modules?: NavModule[];
    /**
     * Your own navigation in place of the module links and their More menu, between `brand` and `actions`: a
     * `NavigationMenu variant="pill"` for grouped pills with sectioned panels. The bar keeps its height, so the
     * shell's top inset still matches it. #1818
     */
    children?: Snippet;
    /** Current path; defaults to the one of the enclosing `AppShellLayout`. */
    pathname?: string;
    /** A plain click on a module goes here with its first path; defaults to the `onNavigate` of the enclosing `AppShellLayout`. */
    onNavigate?: Navigate;
    /** Brand mark at the start of the bar (give the one you give the shell's `brand`). */
    brand?: Snippet;
    /** Controls at the end of the bar (search, notifications, theme, account): `ActionBar` fits them. */
    actions?: Snippet;
    class?: string;
  }

  let { modules = [], pathname, onNavigate, brand, actions, children, class: className = '' }: Props = $props();
  const shell = getContext<SidebarState | undefined>('appshell');
  // No module matches: none is current (the rail's fallback to the first module would light a wrong link here).
  const activeIndex = $derived(matchModuleIndex(modules, pathname ?? shell?.pathname ?? ''));

  const uid = $props.id();
  const menuId = `${uid}-more`;
  const name = (mod: NavModule) => moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new });

  let nav = $state<HTMLElement | null>(null);
  let ruler = $state<HTMLElement | null>(null);
  let menu = $state<HTMLElement | null>(null);
  let moreBtn = $state<HTMLElement | null>(null);
  let menuOpen = $state(false);

  // Widths come from a hidden ruler that always holds every module, so the split depends on the widths and the
  // room only (never on what is on the bar now): the same window gives the same bar after any number of resizes.
  let read = $state<ReturnType<typeof readRuler>>(null);
  const split = $derived(
    read && read.widths.length === modules.length
      ? splitTopNav(modules, read.widths, read.room, read.moreWidth, activeIndex, read.gap)
      : splitTopNav(modules, null, 0, 0, activeIndex, 0)
  );

  function measure() {
    // A hidden bar reads nothing: the last split stays, so it does not flash every module when it shows again.
    if (nav && ruler) read = readRuler(nav, ruler, modules.length) ?? read;
  }
  onMount(() => {
    const ro = new ResizeObserver(measure);
    if (nav) ro.observe(nav);
    if (ruler) ro.observe(ruler);
    return () => ro.disconnect();
  });
  $effect(() => {
    void [modules, t()];
    tick().then(measure);
  });

  const rest = $derived(split.rest.map((i) => modules[i]));
  // Markers of the modules in the menu: a dot on the button, the sum in its name ("More, 99+ unread").
  const pending = $derived(rest.reduce((n, m) => n + (m.badge === 'dot' ? 1 : typeof m.badge === 'number' ? Math.max(0, m.badge) : 0), 0));
  const marked = $derived(rest.some(hasModuleBadge));
  const moreName = $derived(marked ? tb().shellBar.moreUnread(capCount(pending), pending) : t().appShell.more);

  function place() {
    if (!moreBtn || !menu) return;
    const r = moreBtn.getBoundingClientRect();
    menu.style.setProperty('--ca-top-menu-x', `${r.right}px`);
    menu.style.setProperty('--ca-top-menu-y', `${r.bottom + 4}px`);
  }

  function go(e: MouseEvent) {
    if (!isPlainClick(e)) return;
    menu?.hidePopover();
    routeLink(e, onNavigate ?? shell?.navigate, 'tab');
  }
</script>

{#snippet body(mod: NavModule, active: boolean)}
  <mod.icon size={16} stroke-width={active ? 2 : 1.6} />
  <span class="ca-top-nav__label">{mod.label}</span>
  <NavModuleBadge module={mod} />
{/snippet}

<header class="ca-top-nav {className}" data-ca-blur-layer="chrome">
  {#if brand}<div class="ca-top-nav__brand">{@render brand()}</div>{/if}
  {#if children}
    <div class="ca-top-nav__slot">{@render children()}</div>
  {:else}
  <nav class="ca-top-nav__nav" aria-label={t().appShell.moduleNavigation} bind:this={nav}>
    <ul class="ca-top-nav__list" role="list">
      {#each split.shown as i (modules[i].id)}
        {@const mod = modules[i]}
        <li>
          <a
            class={['ca-top-nav__link', { 'ca-top-nav__link--active': i === activeIndex }]}
            href={firstModulePath(mod)} data-tone={mod.tone}
            aria-label={name(mod)}
            aria-current={i === activeIndex ? 'page' : undefined}
            aria-keyshortcuts={mod.shortcut}
            onclick={go}
          >{@render body(mod, i === activeIndex)}</a>
        </li>
      {/each}
      {#if rest.length}
        <li>
          <button
            class="ca-top-nav__link ca-top-nav__more"
            type="button"
            aria-label={moreName}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            popovertarget={menuId}
            bind:this={moreBtn}
          >
            <Ellipsis size={16} />
            <span class="ca-top-nav__label">{t().appShell.more}</span>
            {#if marked}<span class="ca-top-nav__dot" aria-hidden="true"></span>{/if}
          </button>
        </li>
      {/if}
    </ul>
    <!-- Never visible, never in the tab order: every module and the More button at their natural width. -->
    <ul class="ca-top-nav__ruler" aria-hidden="true" inert bind:this={ruler}>
      {#each modules as mod, i (mod.id)}
        <li><span class={['ca-top-nav__link', { 'ca-top-nav__link--active': i === activeIndex }]}>{@render body(mod, i === activeIndex)}</span></li>
      {/each}
      <li>
        <span class="ca-top-nav__link"><Ellipsis size={16} /><span class="ca-top-nav__label">{t().appShell.more}</span></span>
      </li>
    </ul>
  </nav>
  {/if}
  {#if actions}<div class="ca-top-nav__actions">{@render actions()}</div>{/if}
</header>

{#if rest.length}
  <!-- A native popover (top layer, Escape, light dismiss), laid out under the More button. -->
  <ul
    id={menuId}
    class="ca-top-nav__menu glass-overlay"
    role="menu"
    popover="auto"
    aria-label={t().appShell.more}
    bind:this={menu}
    onbeforetoggle={(e) => {
      if (e.newState === 'open') place();
      else if (menu?.contains(document.activeElement)) moreBtn?.focus();
    }}
    ontoggle={(e) => {
      menuOpen = e.newState === 'open';
      if (menuOpen) menu?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    }}
    onkeydown={(e) => {
      if (e.key === 'Tab') menu?.hidePopover();
      else roving(e, menu, '[role=menuitem]');
    }}
  >
    {#each split.rest as i (modules[i].id)}
      {@const mod = modules[i]}
      <li role="none">
        <a
          class="ca-top-nav__menu-item"
          role="menuitem"
          tabindex="-1"
          href={firstModulePath(mod)}
          aria-label={name(mod)} data-tone={mod.tone}
          aria-keyshortcuts={mod.shortcut}
          data-shortcut={mod.shortcut}
          onclick={go}
        >
          <mod.icon size={16} />
          <span class="ca-top-nav__menu-label">{mod.label}</span>
          <NavModuleBadge module={mod} />
        </a>
      </li>
    {/each}
  </ul>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* `NavModuleBadge` sits on the label's end: a dot or a count beside the text, not on a corner. The rest is top-nav.css. */
    .ca-top-nav__link :global(.ca-nav-module-badge),
    .ca-top-nav__menu-item :global(.ca-nav-module-badge) {
      position: static;
      flex: none;
    }
}
</style>
