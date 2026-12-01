<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { getContext, setContext } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import type { NavItem, NavModule, NavSection, PanelOverride, PanelSlotContext } from './types.js';
  import type { Snippet } from 'svelte';
  import { X } from '@lucide/svelte';
  import { findActiveItem, isNavSection } from './types.js';
  import NavList from './NavList.svelte';
  import SectionGroup from './SectionGroup.svelte';
  import PanelResizeHandle from './PanelResizeHandle.svelte';
  import { readShellScroll, saveShellScroll } from './shell-state.js';
  const t = useMessages(appShell);

  /** Other attributes go to the root `<aside>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    modules:           NavModule[];
    activeModuleIndex: number;
    pathname:          string;
    show:              boolean;
    panelW:            number;
    /** Adds the drag handle on the trailing edge. */
    resizable?:        boolean;
    /** Target width in px (what the handle reports as its value); `panelW` is the animated one. */
    width?:            number;
    onResize?:         (width: number) => void;
    onCommit?:         (width: number) => void;
    onResizing?:       (resizing: boolean) => void;
    /** Open state of a section that sets no `defaultOpen` (`AppShellLayout` passes its `sectionsDefaultOpen`). */
    sectionsDefaultOpen?: boolean;
    /** Sits at the top of the panel, above the module header (`AppShellLayout.context`). */
    context?:          Snippet;
    /** Replaces the title of the module header. */
    header?:           Snippet<[PanelSlotContext]>;
    /** Pinned under the list, at the end of the panel. */
    footer?:           Snippet<[PanelSlotContext]>;
    /** Replaces header, list and footer until `onCloseOverride`. */
    override?:         PanelOverride | null;
    onCloseOverride?:  () => void;
    class?:            string;
  }

  let { modules, activeModuleIndex, pathname, show, panelW, resizable = false, width = panelW, onResize, onCommit, onResizing, sectionsDefaultOpen = true, context, header, footer, override = null, onCloseOverride, class: className = '', ...rest }: Props = $props();

  // Sections the user opened or closed while this panel is mounted, by `sectionKey`. The list below
  // is keyed by module, so a module switch remounts its sections: this keeps their choices without
  // `persistPanel`, and never hands one module's state to another module's section (#1173).
  setContext('appshell-sections', new Map<string, boolean>());

  let activeModule = $derived(modules[activeModuleIndex]);

  /** Consecutive loose items form one list (so they can be reordered together); a section is its own run. */
  type Run = { section: NavSection; items?: undefined } | { section?: undefined; items: NavItem[] };
  let runs = $derived.by(() => {
    const out: Run[] = [];
    for (const entry of activeModule?.items ?? []) {
      if (isNavSection(entry)) out.push({ section: entry });
      else {
        const last = out[out.length - 1];
        if (last?.items) last.items.push(entry);
        else out.push({ items: [entry] });
      }
    }
    return out;
  });
  // One winner for the whole module (sections included): an overview item and a deeper sibling are never both current.
  let activeItem = $derived(findActiveItem(activeModule?.items ?? [], pathname));
  const isActiveHere = (item: NavItem) => item === activeItem;

  // Only inside an AppShellLayout with persistPanel (a bare Panel keeps nothing).
  const persist = getContext<{ readonly enabled: boolean } | undefined>('appshell-persist');

  let nav = $state<HTMLElement | null>(null);

  // Scroll is saved per module, so switching module in the rail never lands mid-list of another one.
  // The inline `shellScript` already restored the first one before paint; this covers module
  // switches and client-side navigation. Saved on scroll (debounced) and on pagehide.
  $effect(() => {
    const el = nav;
    const id = activeModule?.id;
    if (!el || !id || !persist?.enabled) return;
    el.scrollTop = readShellScroll()[id] ?? 0;
    let timer: ReturnType<typeof setTimeout>;
    // A hidden nav (below 900px the sidebar is display:none) reads scrollTop 0: keep the saved value.
    const save = () => {
      if (el.clientHeight > 0) saveShellScroll(id, el.scrollTop);
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 100);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
    };
  });
</script>

{#if show || panelW > 1}
  <aside {...rest}
    class="ca-panel {className}"
    data-ca-blur="mat-regular"
    aria-label={t().appShell.sectionNavigation}
    style="--panel-w:{panelW}px; --panel-opacity:{panelW < 20 ? panelW / 20 : 1}"
  >
    {#if context}<div class="ca-panel__context">{@render context()}</div>{/if}
    {#if override}
      <!-- Override: its own header with a close button, then its content; Escape closes it too. -->
      <div class="ca-panel__header" onkeydown={(e) => { if (e.key === 'Escape') onCloseOverride?.(); }} role="presentation">
        <span class="ca-panel__title">{override.label}</span>
        <button type="button" class="ca-panel__close" aria-label={t().appShell.closePanel(override.label)} onclick={() => onCloseOverride?.()}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div class="ca-panel__override" role="presentation" onkeydown={(e) => { if (e.key === 'Escape') onCloseOverride?.(); }}>
        {@render override.content({ close: () => onCloseOverride?.() })}
      </div>
    {:else}
    <!-- Module header -->
    <div class="ca-panel__header">
      {#if header && activeModule}
        {@render header({ module: activeModule })}
      {:else}
        <span class="ca-panel__title">{activeModule?.fullLabel ?? activeModule?.label ?? ''}</span>
      {/if}
    </div>

    <!-- Nav items with top/bottom fade mask -->
    <!-- data-ca-module: the inline shell script restores this module's scroll when none is stored (#826) -->
    <nav class="ca-panel__nav" data-ca-module={activeModule?.id} bind:this={nav}>
      {#if activeModule}
        {#each runs as run, r (`${activeModule.id}/${r}`)}
          {#if run.section}
            <SectionGroup section={run.section} {pathname} active={isActiveHere} moduleId={activeModule.id} defaultOpen={sectionsDefaultOpen} />
          {:else}
            <NavList items={run.items} {pathname} onReorder={activeModule.onReorder} label={activeModule.label} active={isActiveHere} />
          {/if}
        {/each}
      {/if}
    </nav>
    {#if footer && activeModule}
      <div class="ca-panel__footer">{@render footer({ module: activeModule })}</div>
    {/if}
    {/if}
    {#if resizable}
      <PanelResizeHandle {width} onResize={(w) => onResize?.(w)} onCommit={(w) => onCommit?.(w)} onDragChange={(v) => onResizing?.(v)} />
    {/if}
  </aside>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-panel {
      position: relative;
      height: 100%;
      flex-shrink: 0;
      overflow: hidden; /* clip while animating */
      display: flex;
      flex-direction: column;
      width: var(--panel-w, var(--ca-panel-width));
      opacity: var(--panel-opacity, 1);
      background: var(--ca-glass-bg);
      box-shadow: var(--ca-glass-separator);
    }

    /* `AppShellLayout.context`: above the module header, with the same gutter. */
    .ca-panel__context {
      flex-shrink: 0;
      padding: var(--ca-space-2) var(--ca-space-3) 0;
    }

    .ca-panel__header {
      height: var(--ca-header-height);
      flex-shrink: 0;
      display: flex;
      align-items: center;
      padding: 0 var(--ca-space-3);
      box-shadow: inset 0 calc(var(--ca-border-width) * -1) 0 var(--ca-outline-subtle);
    }

    .ca-panel__title {
      font-size: var(--ca-font-size-label);
      font-family: var(--ca-font-display);
      font-weight: var(--ca-font-weight-semibold);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ca-panel__close {
      margin-inline-start: auto;
      flex: none;
      width: var(--ca-space-7);
      height: var(--ca-space-7);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-secondary);
      cursor: pointer;
    }
    .ca-panel__close:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }

    .ca-panel__override {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: var(--ca-space-3);
    }

    /* Pinned to the end of the panel: the list above it scrolls, the footer does not. */
    .ca-panel__footer {
      flex: none;
      margin-top: auto;
      padding: var(--ca-space-2) var(--ca-space-3) var(--ca-space-3);
      box-shadow: inset 0 var(--ca-border-width) 0 var(--ca-outline-subtle);
    }

    .ca-panel__nav {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: var(--ca-space-1-5) var(--ca-space-2) var(--ca-space-4);
      -webkit-mask-image: linear-gradient(
        to bottom,
        transparent 0%,
        black var(--ca-space-2),
        black calc(100% - var(--ca-space-4)),
        transparent 100%
      );
      mask-image: linear-gradient(
        to bottom,
        transparent 0%,
        black var(--ca-space-2),
        black calc(100% - var(--ca-space-4)),
        transparent 100%
      );
    }
    .ca-panel__nav::-webkit-scrollbar { display: none; }
}
</style>
