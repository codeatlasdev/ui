<script lang="ts">
  // Opt-in: with `navigation="top"` on AppShellLayout, put this in its `header`. A horizontal bar of module links
  // in place of the rail and panel (brand at the start, `actions` at the end). Modules that do not fit go to a trailing "More"
  // menu; the current one never does. Below the shell's mobile breakpoint the shell shows the mobile header
  // and the bottom navigation, as with the rail. Shells that do not import it keep all of this out of their bundle.
  import { Ellipsis } from '@lucide/svelte';
  import { getContext, onMount, tick } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { shellBar } from '../../i18n/groups/shellBar.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import { roving } from './rail-keys.js';
  import { readRuler, splitTopNav } from './top-split.js';
  import type { Snippet } from 'svelte';
  import type { NavModule } from './types.js';
  import { firstModulePath, hasModuleBadge, isPlainClick, matchModuleIndex, MODULE_BADGE_MAX, moduleName } from './types.js';
  const t = useMessages(appShell);
  const tb = useMessages(shellBar);

  interface Props {
    /** The modules of the shell (the same list you give `AppShellLayout`, filtered the same way). */
    modules: NavModule[];
    /** Current path; defaults to the one of the enclosing `AppShellLayout`. */
    pathname?: string;
    /** A plain click on a module goes here with its first path; defaults to the `onNavigate` of the enclosing `AppShellLayout`. */
    onNavigate?: (path: string) => void;
    /** Brand mark at the start of the bar (give the one you give the shell's `brand`). */
    brand?: Snippet;
    /** Controls at the end of the bar (search, notifications, theme, account): `ActionBar` fits them. */
    actions?: Snippet;
    class?: string;
  }

  let { modules, pathname, onNavigate, brand, actions, class: className = '' }: Props = $props();
  const shell = getContext<{ pathname: string; navigate: (path: string) => void } | undefined>('appshell');
  // No module matches: none is current (the rail's fallback to the first module would light a wrong link here).
  const activeIndex = $derived(matchModuleIndex(modules, pathname ?? shell?.pathname ?? ''));
  const onSelect = (i: number) => (onNavigate ?? shell?.navigate)?.(firstModulePath(modules[i]));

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
  const moreName = $derived(marked ? tb().shellBar.moreUnread(pending > MODULE_BADGE_MAX ? `${MODULE_BADGE_MAX}+` : String(pending), pending) : t().appShell.more);

  function place() {
    if (!moreBtn || !menu) return;
    const r = moreBtn.getBoundingClientRect();
    menu.style.setProperty('--ca-top-menu-x', `${r.right}px`);
    menu.style.setProperty('--ca-top-menu-y', `${r.bottom + 4}px`);
  }

  function go(e: MouseEvent, i: number) {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    menu?.hidePopover();
    onSelect(i);
  }
</script>

{#snippet body(mod: NavModule, active: boolean)}
  <mod.icon size={16} stroke-width={active ? 2 : 1.6} />
  <span class="ca-top-nav__label">{mod.label}</span>
  <NavModuleBadge module={mod} />
{/snippet}

<header class="ca-top-nav {className}" data-ca-blur-layer="chrome">
  {#if brand}<div class="ca-top-nav__brand">{@render brand()}</div>{/if}
  <nav class="ca-top-nav__nav" aria-label={t().appShell.moduleNavigation} bind:this={nav}>
    <ul class="ca-top-nav__list" role="list">
      {#each split.shown as i (modules[i].id)}
        {@const mod = modules[i]}
        <li>
          <a
            class="ca-top-nav__link"
            class:ca-top-nav__link--active={i === activeIndex}
            href={firstModulePath(mod)}
            aria-label={name(mod)}
            aria-current={i === activeIndex ? 'page' : undefined}
            aria-keyshortcuts={mod.shortcut}
            onclick={(e) => go(e, i)}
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
        <li><span class="ca-top-nav__link" class:ca-top-nav__link--active={i === activeIndex}>{@render body(mod, i === activeIndex)}</span></li>
      {/each}
      <li>
        <span class="ca-top-nav__link"><Ellipsis size={16} /><span class="ca-top-nav__label">{t().appShell.more}</span></span>
      </li>
    </ul>
  </nav>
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
          aria-label={name(mod)}
          aria-keyshortcuts={mod.shortcut}
          data-shortcut={mod.shortcut}
          onclick={(e) => go(e, i)}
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
    .ca-top-nav {
      position: relative;
      z-index: var(--ca-z-nav);
      display: flex;
      align-items: center;
      gap: var(--ca-space-4);
      height: var(--ca-header-height);
      padding-inline: var(--ca-space-4);
      box-sizing: border-box;
      background-color: var(--ca-glass-tint-chrome);
      box-shadow: inset 0 calc(var(--ca-border-width) * -1) 0 var(--ca-outline-subtle);
    }
    /* No transparency asked: an opaque fill (the blur layer is already off); forced colours: the system canvas. */
    @media (prefers-reduced-transparency: reduce) {
      .ca-top-nav { background-color: var(--ca-glass-tint-solid); }
    }
    @media (forced-colors: active) {
      .ca-top-nav { background-color: Canvas; box-shadow: none; }
    }

    .ca-top-nav__brand {
      display: flex;
      align-items: center;
      flex: none;
    }

    /* Takes what the brand and the actions leave: its width never depends on its own content (the split reads it). */
    .ca-top-nav__nav {
      position: relative;
      flex: 1 1 0;
      min-width: 0;
      overflow: hidden;
    }
    .ca-top-nav__list,
    .ca-top-nav__ruler {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ca-top-nav__ruler {
      position: absolute;
      inset-block-start: 0;
      inset-inline-start: 0;
      inline-size: max-content;
      visibility: hidden;
      pointer-events: none;
    }

    .ca-top-nav__link {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1-5);
      min-height: var(--ca-control-height);
      padding: 0 var(--ca-space-3);
      border: none;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-secondary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      white-space: nowrap;
      text-decoration: none;
      cursor: pointer;
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color      var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-top-nav__link:hover {
      background: color-mix(in oklab, var(--ca-brand-main) 8%, transparent);
      color: var(--ca-text-primary);
    }
    .ca-top-nav__link--active {
      background: color-mix(in oklab, var(--ca-brand-main) 14%, transparent);
      color: var(--ca-brand-text);
    }
    .ca-top-nav__link { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    /* The marker sits on the label's end: the bar's badge is a dot or a count beside the text, not on a corner. */
    .ca-top-nav__link :global(.ca-nav-module-badge),
    .ca-top-nav__dot {
      position: static;
      flex: none;
    }
    .ca-top-nav__dot {
      width: var(--ca-space-2);
      height: var(--ca-space-2);
      border-radius: var(--ca-radius-round);
      background: var(--ca-brand-fill);
    }

    .ca-top-nav__actions {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      flex: none;
    }

    /* The "More" menu: a popover (top layer) under the button; JS writes the two offsets. */
    .ca-top-nav__menu {
      position: fixed;
      inset: auto;
      inset-inline-start: auto;
      inset-block-start: var(--ca-top-menu-y, var(--ca-header-height));
      inset-inline-end: calc(100vw - var(--ca-top-menu-x, 100vw));
      margin: 0;
      padding: var(--ca-space-1);
      list-style: none;
      min-width: calc(var(--ca-space-unit) * 40);
      max-block-size: calc(var(--ca-vh) - var(--ca-header-height));
      overflow-y: auto;
      border-radius: var(--ca-radius-lg);
      color: var(--ca-text-primary);
    }
    .ca-top-nav__menu-item {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-height: var(--ca-control-height);
      padding: 0 var(--ca-space-3);
      border-radius: var(--ca-radius-sm);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
      text-decoration: none;
      cursor: pointer;
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    }
    .ca-top-nav__menu-item:hover,
    .ca-top-nav__menu-item:focus-visible { background: var(--ca-action-hover); }
    .ca-top-nav__menu-label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-top-nav__menu-item :global(.ca-nav-module-badge) {
      position: static;
      flex: none;
    }
    /* Drawn by CSS, like the badge: text in the link would join its visible label and the name could not contain it. */
    .ca-top-nav__menu-item[data-shortcut]::after {
      content: attr(data-shortcut);
      flex: none;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
}
</style>
