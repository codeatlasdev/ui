<script lang="ts">
  // `AppShellLayout navigation={SidebarNav}` (`@codeatlasdev/ui/shell/sidebar`): one column that lists every module as a
  // group, its sections nested under it. Expanded it is the whole map of the app; collapsed it is the Rail (icons,
  // tooltips, badges) with a button to open it again. The shell owns the width (one spring with the content offset) and
  // the open state; `[` and the button toggle it. It is a subpath of its own so an app on the rail never ships it.
  import { setContext, untrack } from 'svelte';
  import { ChevronRight, PanelLeftClose, PanelLeftOpen } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { createIds } from '../../primitives/index.js';
  import Rail from './Rail.svelte';
  import NavList from './NavList.svelte';
  import PanelNavItem from './PanelNavItem.svelte';
  import SectionGroup from './SectionGroup.svelte';
  import { readSectionOpen, writeSectionOpen } from './shell-state.js';
  import { registerHotkey } from '../../stores/hotkeys.svelte.js';
  import type { NavModule, SidebarNavProps } from './types.js';
  import { firstModulePath, moduleName } from './types.js';
  import { findActiveItem, leafCount, moduleItem, navRuns } from './nav-tree.js';
  const t = useMessages(appShell);

  let { modules, activeIndex, pathname, open, extra, onToggle, onNavigate, brand, context, top, bottom, persist, sectionsDefaultOpen = true, tooltip, overflow }: SidebarNavProps = $props();

  setContext('appshell-sections', new Map<string, boolean>());

  // `[` opens and closes the sidebar, as in most desktop apps with one; the rail's panel keeps its own controls.
  $effect(() => registerHotkey({ keys: '[', description: t().appShell.toggleSidebar, handler: () => toggle(!!document.activeElement?.closest('.ca-sidebar')) }));

  // One current page for the whole sidebar: an overview and a deeper sibling are never both lit.
  const activeItem = $derived(findActiveItem(modules[activeIndex]?.items ?? [], pathname));

  // Group open state: the user's last choice (stored under `sidebar/<module id>`), else open.
  let groupOpen = $state<Record<string, boolean>>({});
  function isOpen(mod: NavModule, i: number): boolean {
    if (i === activeIndex) return groupOpen[mod.id] ?? true;
    return groupOpen[mod.id] ?? (persist ? readSectionOpen('sidebar', mod.id) : undefined) ?? true;
  }
  function toggleGroup(mod: NavModule, i: number) {
    const next = !isOpen(mod, i);
    groupOpen = { ...groupOpen, [mod.id]: next };
    if (persist) writeSectionOpen('sidebar', mod.id, next);
  }

  // Folding swaps the button under the focus for its counterpart in the other bar: hand the focus over.
  let handover = $state(false);
  function toggle(focused = true) {
    handover = focused;
    onToggle();
  }
  function takeFocus(el: HTMLElement) {
    untrack(() => {
      if (handover) el.focus({ preventScroll: true });
      handover = false;
    });
  }

  const uid = $props.id();
  const ids = createIds(uid);
  const fade = $derived(Math.min(1, extra / 96));
</script>

{#snippet group(mod: NavModule, i: number)}
  {@const isOpenNow = isOpen(mod, i)}
  <div class="ca-sidenav__group" data-current={i === activeIndex ? '' : undefined}>
    <button
      type="button"
      class="ca-sidenav__group-trigger"
      aria-expanded={isOpenNow}
      aria-controls={ids.part(`g-${mod.id}`)}
      onclick={() => toggleGroup(mod, i)}
    >
      <span class="ca-sidenav__group-icon" data-tone={mod.tone} aria-hidden="true"><mod.icon size={16} /></span>
      <span class="ca-sidenav__group-label">{moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new })}</span>
      <span class={['ca-sidenav__chevron', { 'ca-sidenav__chevron--open': isOpenNow }]} aria-hidden="true"><ChevronRight size={14} /></span>
    </button>
    <div class="ca-sidenav__group-body" id={ids.part(`g-${mod.id}`)} hidden={!isOpenNow}>
      {#each navRuns(mod.items) as run, r (`${mod.id}/${r}`)}
        {#if run.section}
          <SectionGroup section={run.section} {pathname} active={(it) => it === activeItem} moduleId={mod.id} defaultOpen={sectionsDefaultOpen} />
        {:else}
          <NavList items={run.items} {pathname} onReorder={mod.onReorder} label={mod.label} active={(it) => it === activeItem} />
        {/if}
      {/each}
    </div>
  </div>
{/snippet}

{#if open || extra > 1}
  <aside
    class="ca-sidenav"
    aria-label={t().appShell.moduleNavigation}
    style="--sidenav-extra:{extra}px; --sidenav-fade:{fade}"
    inert={(!open && !handover) || undefined}
  >
    <div class="ca-sidenav__head">
      {#if brand}<div class="ca-sidenav__brand">{@render brand({ collapsed: false })}</div>{/if}
      <button type="button" class="ca-sidenav__toggle" aria-label={t().appShell.closeNavigation} aria-keyshortcuts="[" title={`${t().appShell.closeNavigation} ([)`} onclick={() => toggle()} {@attach takeFocus}>
        <PanelLeftClose size={16} aria-hidden="true" />
      </button>
    </div>
    {#if context}<div class="ca-sidenav__top">{@render context({ collapsed: false })}</div>{/if}
    {#if top}<div class="ca-sidenav__top">{@render top({ collapsed: false })}</div>{/if}
    <nav class="ca-sidenav__nav" aria-label={t().appShell.sectionNavigation}>
      {#each modules as mod, i (mod.id)}
        {#if leafCount(mod) <= 1}
          <div class="ca-sidenav__direct">
            <PanelNavItem item={moduleItem(mod)} isActive={i === activeIndex} href={firstModulePath(mod)} />
          </div>
        {:else}
          {@render group(mod, i)}
        {/if}
      {/each}
    </nav>
    {#if bottom}<div class="ca-sidenav__foot">{@render bottom({ collapsed: false })}</div>{/if}
  </aside>
{/if}

{#snippet railTop()}
  <button type="button" class="ca-sidenav__toggle ca-sidenav__toggle--rail" aria-label={t().appShell.openNavigation} aria-keyshortcuts="[" title={`${t().appShell.openNavigation} ([)`} onclick={() => toggle()} {@attach takeFocus}>
    <PanelLeftOpen size={16} aria-hidden="true" />
  </button>
  {@render context?.({ collapsed: true })}
  {@render top?.({ collapsed: true })}
{/snippet}

{#if !open && extra <= 1}
  <Rail
    {modules}
    {activeIndex}
    {brand}
    top={railTop}
    {bottom}
    {tooltip}
    {overflow}
    onSelect={(i) => onNavigate?.(firstModulePath(modules[i]), 'tab')}
  />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-sidenav {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      width: calc(var(--ca-rail-width) + var(--sidenav-extra));
      overflow: hidden;
      background: var(--ca-sidenav-bg, var(--ca-chrome-surface, var(--ca-surface-raised)));
      box-shadow: inset calc(var(--ca-border-width) * -1) 0 0 var(--ca-sidenav-edge, var(--ca-outline-subtle));
    }
    /* The contents keep their full width while the column grows or shrinks: nothing rewraps mid-animation. */
    .ca-sidenav > * {
      min-width: var(--ca-sidenav-width, 16rem);
      opacity: var(--sidenav-fade);
    }

    .ca-sidenav__head {
      flex: none;
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-height: var(--ca-header-height);
      padding: var(--ca-space-2) var(--ca-space-2) var(--ca-space-2) var(--ca-space-3);
      box-sizing: border-box;
    }
    .ca-sidenav__brand {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
    }
    .ca-sidenav__toggle {
      flex: none;
      display: inline-grid;
      place-items: center;
      width: var(--ca-space-8);
      height: var(--ca-space-8);
      margin-inline-start: auto;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-secondary);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard), color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-sidenav__toggle:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }
    @media (pointer: coarse) {
      .ca-sidenav__toggle {
        width: var(--ca-touch-target);
        height: var(--ca-touch-target);
      }
    }

    .ca-sidenav__top {
      flex: none;
      padding: 0 var(--ca-space-3) var(--ca-space-2);
    }

    .ca-sidenav__nav {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
      scrollbar-width: none;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-0-5);
      padding: var(--ca-space-1) var(--ca-space-2) var(--ca-space-4);
      -webkit-mask-image: linear-gradient(to bottom, transparent 0, Canvas var(--ca-space-2), Canvas calc(100% - var(--ca-space-4)), transparent 100%);
      mask-image: linear-gradient(to bottom, transparent 0, Canvas var(--ca-space-2), Canvas calc(100% - var(--ca-space-4)), transparent 100%);
    }

    /* A group: the module's icon and name as a quiet trigger; its pages indent under a hairline. */
    .ca-sidenav__group + .ca-sidenav__group,
    .ca-sidenav__direct + .ca-sidenav__group,
    .ca-sidenav__group + .ca-sidenav__direct {
      margin-top: var(--ca-space-2);
    }
    .ca-sidenav__group-trigger {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      width: 100%;
      min-height: var(--ca-control-height);
      padding: 0 var(--ca-space-2) 0 var(--ca-space-3);
      border: 0;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-secondary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      text-align: start;
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard), color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-sidenav__group-trigger:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }
    .ca-sidenav__group[data-current] > .ca-sidenav__group-trigger {
      color: var(--ca-text-primary);
    }
    .ca-sidenav__group[data-current] .ca-sidenav__group-icon {
      color: var(--ca-brand-text);
    }
    .ca-sidenav__group-icon {
      display: inline-flex;
      flex: none;
    }
    .ca-sidenav__group-label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-sidenav__chevron {
      display: inline-flex;
      flex: none;
      color: var(--ca-text-hint);
      transition: transform var(--ca-duration-fast) var(--ca-ease-spring, var(--ca-ease-standard));
    }
    .ca-sidenav__chevron--open {
      transform: rotate(90deg);
    }
    :global(:dir(rtl)) .ca-sidenav__chevron:not(.ca-sidenav__chevron--open) {
      transform: scaleX(-1);
    }
    .ca-sidenav__group-body {
      position: relative;
      margin-inline-start: calc(var(--ca-space-3) + var(--ca-space-2));
      padding-inline-start: var(--ca-space-2);
      box-shadow: inset var(--ca-border-width) 0 0 var(--ca-outline-subtle);
    }

    .ca-sidenav__foot {
      flex: none;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-1);
      padding: var(--ca-space-2) var(--ca-space-3) calc(var(--ca-space-3) + var(--ca-safe-bottom));
      box-shadow: inset 0 var(--ca-border-width) 0 var(--ca-outline-subtle);
    }

    .ca-sidenav__toggle--rail {
      margin: 0 auto var(--ca-space-1);
    }

    @media (prefers-reduced-motion: reduce) {
      .ca-sidenav__chevron { transition: none; }
    }
}
</style>
