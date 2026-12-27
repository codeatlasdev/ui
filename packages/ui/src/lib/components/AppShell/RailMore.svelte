<script lang="ts">
  import '../layer-text.css';
  // Opt-in: pass `railOverflow={RailMore}` to AppShellLayout. A rail too short for every module keeps the
  // ones that fit and lists the rest here, in a menu beside the "More" button. Shells that do not import
  // it keep the measuring and the menu out of their bundle.
  import { onMount, tick } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import { roving } from './rail-keys.js';
  import type { RailMoreProps } from './types.js';
  import { moduleName, startsGroup } from './types.js';
  const t = useMessages(appShell);

  let { id, modules, dock, anchor, fitting = $bindable(Infinity), open = $bindable(false), activeIndex, labels, onSelect }: RailMoreProps = $props();

  let menu = $state<HTMLElement | null>(null);
  let shown = $derived(Math.min(fitting, modules.length));
  let rest = $derived(modules.slice(shown));
  const name = (mod: (typeof modules)[number]) => moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new });

  /** How many modules the dock holds, from the rendered items: the pitch of one item, the room, the group gaps. */
  function fit() {
    if (!dock) return;
    const items = dock.querySelectorAll<HTMLElement>(':scope > li:not(.ca-rail__more)');
    if (!items.length) return;
    const style = getComputedStyle(dock);
    const gap = parseFloat(style.rowGap) || 0;
    const room = dock.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const h = Math.max(...Array.from(items, (li) => li.offsetHeight));
    const grouped = dock.querySelector<HTMLElement>('.ca-rail__li--group-start');
    const groupGap = grouped ? parseFloat(getComputedStyle(grouped).marginTop) || 0 : 0;
    const used = (n: number) => {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += h + (i > 0 ? gap + (startsGroup(modules, i) ? groupGap : 0) : 0);
      return sum;
    };
    let n = modules.length;
    // One slot is the More button itself.
    if (used(n) > room) for (n = n - 1; n > 1 && used(n) + gap + h > room; n--);
    fitting = n;
  }

  onMount(() => {
    const ro = new ResizeObserver(fit);
    if (dock) ro.observe(dock);
    return () => ro.disconnect();
  });
  // Modules or labels changed: render them all and measure again.
  $effect(() => {
    void [modules, labels];
    fitting = Infinity;
    tick().then(fit);
  });

  function place() {
    if (!anchor || !menu) return;
    const r = anchor.getBoundingClientRect();
    menu.style.setProperty('--ca-rail-menu-x', `${r.right + 8}px`);
    menu.style.setProperty('--ca-rail-menu-b', `${window.innerHeight - r.bottom}px`);
  }
</script>

{#if shown < modules.length}
  <!-- A native popover (top layer, Escape, light dismiss), laid out beside the More button. -->
  <ul
    {id}
    class="ca-rail__menu glass-overlay"
    role="menu"
    popover="auto"
    aria-label={t().appShell.more}
    bind:this={menu}
    onbeforetoggle={(e) => {
      if (e.newState === 'open') place();
      else if (menu?.contains(document.activeElement)) anchor?.focus();
    }}
    ontoggle={(e) => {
      open = e.newState === 'open';
      if (open) menu?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    }}
    onkeydown={(e) => {
      if (e.key === 'Tab') menu?.hidePopover();
      else roving(e, menu, '[role=menuitem]');
    }}
  >
    {#each rest as mod, j}
      {@const i = shown + j}
      <li role="none">
        <button
          class={['ca-rail__menu-item', { 'ca-rail__menu-item--active': i === activeIndex }]}
          type="button"
          role="menuitem"
          tabindex="-1"
          aria-label={name(mod)} data-tone={mod.tone}
          aria-current={i === activeIndex ? 'page' : undefined}
          aria-keyshortcuts={mod.shortcut}
          data-shortcut={mod.shortcut}
          onclick={() => { menu?.hidePopover(); onSelect(i); }}
        >
          <mod.icon size={18} stroke-width={i === activeIndex ? 2 : 1.6} />
          <span class="ca-rail__menu-label">{mod.label}</span>
          <NavModuleBadge module={mod} />
        </button>
      </li>
    {/each}
  </ul>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The "More" menu: a popover (top layer) laid out beside the button; JS writes the two offsets. */
    .ca-rail__menu {
      position: fixed;
      inset: auto;
      inset-inline-start: var(--ca-rail-menu-x, var(--ca-rail-width));
      inset-block-end: var(--ca-rail-menu-b, 0px);
      margin: 0;
      padding: var(--ca-space-1);
      list-style: none;
      min-width: var(--ca-rail-menu-min-width, calc(var(--ca-space-unit) * 40));
      max-block-size: calc(var(--ca-vh) - var(--ca-space-4));
      overflow-y: auto;
      border-radius: var(--ca-radius-lg);
      color: var(--ca-text-primary);
    }
    .ca-rail__menu-item {
      position: relative;
      width: 100%;
      min-height: var(--ca-control-height);
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      padding: 0 var(--ca-space-3);
      border: none;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      text-align: start;
      cursor: pointer;
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    }
    .ca-rail__menu-item:hover:not(.ca-rail__menu-item--active),
    .ca-rail__menu-item:focus-visible { background: var(--ca-action-hover); }
    .ca-rail__menu-item--active { color: color-mix(in oklab, var(--ca-brand-text) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary)); background: color-mix(in oklab, transparent var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-selected)); }
    .ca-rail__menu-label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-rail__menu-item :global(.ca-nav-module-badge) {
      position: static;
      flex: none;
    }
    /* Drawn by CSS, like the badge: text in the button would join its visible label and the name could not contain it. */
    .ca-rail__menu-item[data-shortcut]::after {
      content: attr(data-shortcut);
      flex: none;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
}
</style>
