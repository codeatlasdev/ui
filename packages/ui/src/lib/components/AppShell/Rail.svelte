<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { tick, type Component, type Snippet } from 'svelte';
  import type { ShellSlot } from './shell-slot.js';
  import { Ellipsis } from '@lucide/svelte';
  import { roving } from './rail-keys.js';
  import type { NavModule, RailMoreProps, RailTooltipProps } from './types.js';
  import { hasModuleBadge, moduleName, startsGroup } from './types.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import { reducedMotion } from '../../stores/reduced-motion.svelte.js';
  const t = useMessages(appShell);

  /** Other attributes go to the root `<nav>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    modules:     NavModule[];
    activeIndex: number;
    onSelect:    (index: number) => void;
    /** Brand mark at the top of the rail. Defaults to the "CA" wordmark. */
    brand?:      Snippet<[ShellSlot]>;
    /** Control between the brand and the modules, e.g. a search / ⌘K trigger. */
    top?:        Snippet<[ShellSlot]>;
    /** Items pinned to the bottom of the rail (avatar, notifications, etc.) */
    bottom?:     Snippet<[ShellSlot]>;
    /** Shows the module label under each icon (small caption). The button's name is the same either way. */
    labels?:     boolean;
    /** The hairline under the brand and the one above the bottom slot. */
    separators?: boolean;
    /**
     * What a dock too short for every module does. Unset it scrolls, with an edge fade and a chevron button
     * where more lies beyond. Pass the exported `RailMore` to keep the modules that fit and move the rest
     * into a trailing "More" menu.
     */
    overflow?:   Component<RailMoreProps>;
    /** The exported `RailTooltip`: a styled tooltip on each icon, in place of the browser's `title`. */
    tooltip?:    Component<RailTooltipProps>;
    class?:      string;
  }

  let { modules, activeIndex, onSelect, brand, top, bottom, labels = false, separators = true, overflow, tooltip, class: className = '', ...rest }: Props = $props();

  // Dock magnification: track mouseY, scale the glyph near the cursor. The button keeps its
  // box (a scaled button would cover the active neighbour), and the amount follows
  // --ca-motion-scale in CSS: 0 (motion.scale: 0, prefers-reduced-motion) turns it off.
  let mouseY  = $state(Infinity);
  let iconEls = $state<(HTMLElement | null)[]>([]);

  const uid = $props.id();
  const menuId = `${uid}-more`;
  const name = (mod: NavModule) => moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new });

  let dock = $state<HTMLElement | null>(null);
  let moreBtn = $state<HTMLElement | null>(null);
  let menuOpen = $state(false);

  // With an `overflow` component (RailMore) the dock holds as many modules as fit and the rest go to its
  // menu: it measures and writes `shown`. `Infinity` renders every module so there is something to measure.
  let fitting = $state(Infinity);
  let shown = $derived(Math.min(fitting, modules.length));
  let moreMode = $derived(!!overflow && shown < modules.length);
  let overflowed = $derived(modules.slice(shown));
  let moreActive = $derived(moreMode && activeIndex >= shown);
  let moreMarker = $derived(overflowed.find((m) => hasModuleBadge(m)));

  // ── Scroll mode (no `overflow`): where more lies beyond the visible part of the dock.
  let canUp = $state(false);
  let canDown = $state(false);
  function measureScroll() {
    if (!dock) return;
    canUp = !overflow && dock.scrollTop > 1;
    canDown = !overflow && dock.scrollTop + dock.clientHeight < dock.scrollHeight - 1;
  }
  function scrollDock(dir: 1 | -1) {
    dock?.scrollBy({ top: dir * dock.clientHeight * 0.8, behavior: reducedMotion.value ? 'auto' : 'smooth' });
  }

  $effect(() => {
    void [modules, labels, overflow];
    if (!dock) return;
    tick().then(measureScroll);
    const ro = new ResizeObserver(measureScroll);
    ro.observe(dock);
    return () => ro.disconnect();
  });
  // The current module stays in view when the dock scrolls. Moves the dock's own scroll only:
  // `scrollIntoView` would also move the page's tab starting point.
  $effect(() => {
    const el = overflow ? null : iconEls[activeIndex];
    if (!el || !dock) return;
    const d = dock.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.top < d.top) dock.scrollTop += r.top - d.top;
    else if (r.bottom > d.bottom) dock.scrollTop += r.bottom - d.bottom;
  });

  // ── One tab stop for the whole dock (roving tabindex): the module the user last focused, else the
  // current one. Index `shown` is the More button.
  let stop = $state<number | null>(null);
  $effect(() => { void activeIndex; stop = null; });
  let tabStop = $derived(Math.min(stop ?? Math.max(0, activeIndex), moreMode ? shown : shown - 1));

  function scaleFor(i: number): number {
    const el = iconEls[i];
    if (!el || !Number.isFinite(mouseY)) return 1;
    const rect   = el.getBoundingClientRect();
    const center = rect.top + rect.height / 2;
    const dist   = Math.abs(mouseY - center);
    const maxDist = 72;
    return dist >= maxDist ? 1 : 1 + 0.35 * (1 - dist / maxDist);
  }
</script>

<nav {...rest}
  class="ca-rail {className}"
  data-ca-blur="mat-regular"
  aria-label={t().appShell.moduleNavigation}
  onmousemove={chain(rest.onmousemove, (e) => (mouseY = e.clientY))}
  onmouseleave={chain(rest.onmouseleave, () => (mouseY = Infinity))}
>
  <!-- Logo -->
  {#if brand}
    <div class="ca-rail__logo">{@render brand({ collapsed: true })}</div>
  {:else}
    <div class="ca-rail__logo" aria-hidden="true">
      <span class="ca-rail__logo-mark">CA</span>
    </div>
  {/if}

  {#if separators}<div class="ca-rail__sep" aria-hidden="true"></div>{/if}

  <!-- Top slot: search / ⌘K trigger -->
  {#if top}
    <div class="ca-rail__top">{@render top({ collapsed: true })}</div>
  {/if}

  <!-- Module icons: flex:1 so they push bottom items down -->
  <div class="ca-rail__dock-wrap">
    {#if canUp}
      <button type="button" class="ca-rail__scroll ca-rail__scroll--up" tabindex="-1" aria-hidden="true" onclick={() => scrollDock(-1)}></button>
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <ul
      class={['ca-rail__dock', { 'ca-rail__dock--up': canUp, 'ca-rail__dock--down': canDown }]}
      data-ca-overflow={overflow ? 'more' : 'scroll'}
      role="list"
      bind:this={dock}
      onscroll={measureScroll}
      onfocusin={(e) => { const i = (e.target as HTMLElement).dataset.caI; if (i !== undefined) stop = +i; }}
      onkeydown={(e) => roving(e, dock, '.ca-rail__icon')}
    >
      {#each modules.slice(0, shown) as mod, i}
        {@const Icon   = mod.icon}
        {@const active = i === activeIndex}
        <li class={{ 'ca-rail__li--group-start': startsGroup(modules, i) }}>
          <button
            class={['ca-rail__icon', { 'ca-rail__icon--active': active, 'ca-rail__icon--labeled': labels }]}
            aria-label={name(mod)} data-tone={mod.tone}
            aria-current={active ? 'page' : undefined}
            title={tooltip ? undefined : mod.fullLabel ?? mod.label}
            type="button"
            data-ca-i={i}
            tabindex={i === tabStop ? 0 : -1}
            bind:this={iconEls[i]}
            style="--rail-scale:{scaleFor(i)}"
            onclick={() => onSelect(i)}
          >
            {#if active}
              <span class="ca-rail__pip" aria-hidden="true"></span>
            {/if}
            <Icon size={18} stroke-width={active ? 2 : 1.6} />
            {#if labels}<span class="ca-rail__label" aria-hidden="true">{mod.label}</span>{/if}
            <NavModuleBadge module={mod} />
          </button>
        </li>
      {/each}
      {#if moreMode}
        <li class="ca-rail__more">
          <button
            class={['ca-rail__icon', { 'ca-rail__icon--active': moreActive, 'ca-rail__icon--labeled': labels }]}
            type="button"
            aria-label={moreMarker ? `${t().appShell.more}, ${t().appShell.new}` : t().appShell.more}
            aria-current={moreActive ? 'page' : undefined}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            popovertarget={menuId}
            data-ca-i={shown}
            tabindex={shown === tabStop ? 0 : -1}
            bind:this={moreBtn}
          >
            {#if moreActive}<span class="ca-rail__pip" aria-hidden="true"></span>{/if}
            <Ellipsis size={18} stroke-width={moreActive ? 2 : 1.6} />
            {#if labels}<span class="ca-rail__label" aria-hidden="true">{t().appShell.more}</span>{/if}
            {#if moreMarker}<NavModuleBadge module={{ ...moreMarker, badge: 'dot' }} />{/if}
          </button>
        </li>
      {/if}
    </ul>
    {#if canDown}
      <button type="button" class="ca-rail__scroll ca-rail__scroll--down" tabindex="-1" aria-hidden="true" onclick={() => scrollDock(1)}></button>
    {/if}
    {#if tooltip}
      {@const Tip = tooltip}
      <Tip {modules} {dock} />
    {/if}
    {#if overflow}
      {@const More = overflow}
      <More id={menuId} {modules} {dock} anchor={moreBtn} bind:fitting bind:open={menuOpen} {activeIndex} {labels} {onSelect} />
    {/if}
  </div>

  <!-- Bottom slot: avatar, notifications, logout… -->
  {#if bottom}
    <div class="ca-rail__bottom">
      {#if separators}<div class="ca-rail__bottom-sep" aria-hidden="true"></div>{/if}
      {@render bottom({ collapsed: true })}
    </div>
  {/if}
</nav>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-rail {
      width: var(--ca-rail-width);
      flex-shrink: 0;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0;
      z-index: 1;
      background: var(--ca-glass-bg);
      box-shadow: var(--ca-glass-separator);
    }

    /* ── Logo ─────────────────────────────────────────────────────── */
    .ca-rail__logo {
      width: var(--ca-rail-width);
      height: var(--ca-header-height);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .ca-rail__logo-mark {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-bold);
      letter-spacing: var(--ca-heading-tracking);
      color: var(--ca-brand-text);
    }

    .ca-rail__sep {
      width: var(--ca-space-7);
      height: var(--ca-border-width);
      background: var(--ca-outline-subtle);
      margin-bottom: var(--ca-space-2);
      flex-shrink: 0;
    }

    /* ── Module dock ─────────────────────────────────────────────── */
    /* flex:1 pushes the bottom slot to the bottom of the rail; the wrapper anchors the scroll chevrons. */
    .ca-rail__dock-wrap {
      position: relative;
      flex: 1;
      min-height: 0;
      width: 100%;
      display: flex;
      flex-direction: column;
    }

    .ca-rail__dock {
      list-style: none;
      margin: 0;
      padding: 0 var(--ca-space-1-5);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ca-space-0-5);
      flex: 1;
      min-height: 0;
      width: 100%;
      overflow: hidden;
    }

    /* A dock too short for its modules scrolls: no bar, an edge fade and a chevron where more lies beyond. */
    .ca-rail__dock[data-ca-overflow='scroll'] {
      overflow-y: auto;
      scrollbar-width: none;
      -webkit-mask-image: linear-gradient(to bottom, transparent 0, black var(--rail-fade-t, 0px), black calc(100% - var(--rail-fade-b, 0px)), transparent 100%);
      mask-image: linear-gradient(to bottom, transparent 0, black var(--rail-fade-t, 0px), black calc(100% - var(--rail-fade-b, 0px)), transparent 100%);
    }
    .ca-rail__dock[data-ca-overflow='scroll']::-webkit-scrollbar { display: none; }
    .ca-rail__dock--up   { --rail-fade-t: var(--ca-space-8); }
    .ca-rail__dock--down { --rail-fade-b: var(--ca-space-8); }

    .ca-rail__scroll {
      position: absolute;
      inset-inline: var(--ca-space-1-5);
      z-index: 1;
      height: var(--ca-space-5);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-secondary);
      cursor: pointer;
    }
    .ca-rail__scroll:hover { color: var(--ca-text-primary); }
    /* The chevron is drawn, not an icon component: the shell's bundle pays for every glyph it imports. */
    .ca-rail__scroll::before {
      content: '';
      width: var(--ca-space-1-5);
      height: var(--ca-space-1-5);
      border: solid currentColor;
      border-width: 0 var(--ca-border-width-focus) var(--ca-border-width-focus) 0;
      transform: translateY(-25%) rotate(45deg);
    }
    .ca-rail__scroll--up::before { transform: translateY(25%) rotate(-135deg); }
    .ca-rail__scroll--up   { top: 0; }
    .ca-rail__scroll--down { bottom: 0; }

    /* A group starts after a hairline in the gap above its first item. */
    .ca-rail__li--group-start {
      position: relative;
      margin-top: var(--ca-space-2);
    }
    .ca-rail__li--group-start::before {
      content: '';
      position: absolute;
      top: calc(var(--ca-space-1) * -1);
      inset-inline: var(--ca-space-2);
      height: var(--ca-border-width);
      background: var(--ca-outline-subtle);
    }

    .ca-rail__dock li { width: 100%; }

    .ca-rail__icon {
      position: relative;
      width: 100%;
      height: var(--ca-rail-item-h, var(--ca-space-10));
      border-radius: var(--ca-radius-md);
      border: none;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--ca-text-hint);
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color      var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-rail__icon > :global(svg) {
      /* --ca-rail-icon resizes the glyph; the 18px is the size attribute the markup carries. */
      width: var(--ca-rail-icon, 18px);
      height: var(--ca-rail-icon, 18px);
      transform-origin: center;
      /* --rail-scale runs 1..1.35; the motion scale scales the extra part, 0 keeps 1 */
      transform: scale(calc(1 + (var(--rail-scale, 1) - 1) * min(1, var(--ca-motion-scale, 1))));
    }

    .ca-rail__icon:hover {
      background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 8%, transparent) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-hover));
      color: var(--ca-text-primary);
    }

    .ca-rail__icon--active {
      /* The current place is neutral; `--ca-nav-brand: 100%` (theme `components.shell.tone: "brand"`) mixes to brand. */
      background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 14%, transparent) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-selected));
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
    }

    .ca-rail__icon { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    /* Labeled rail: glyph with a caption under it. The name never depends on the caption. */
    .ca-rail__icon--labeled {
      height: auto;
      min-height: var(--ca-rail-item-h, var(--ca-space-10));
      flex-direction: column;
      gap: var(--ca-space-0-5);
      padding: var(--ca-space-1-5) 0;
    }

    .ca-rail__label {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ca-font-size-nano);
      font-weight: var(--ca-font-weight-medium);
      line-height: var(--ca-line-height-tight);
    }

    .ca-rail__top {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0 var(--ca-space-1-5) var(--ca-space-2);
      box-sizing: border-box;
      flex-shrink: 0;
    }

    /* Active left-side pip */
    .ca-rail__pip {
      position: absolute;
      left: var(--ca-border-width);
      top: 50%;
      transform: translateY(-50%);
      width: var(--ca-rail-pip-w, var(--ca-space-1));
      height: var(--ca-rail-pip-h, var(--ca-space-4));
      border-radius: var(--ca-radius-round);
      background: color-mix(in oklab, var(--ca-brand-main) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
      box-shadow: 0 0 var(--ca-space-2) color-mix(in oklab, var(--ca-glow-primary-strong) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), transparent);
    }

    /* ── Bottom slot ─────────────────────────────────────────────── */
    .ca-rail__bottom {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0 var(--ca-space-1-5) var(--ca-space-2);
      flex-shrink: 0;
      width: 100%;
      gap: var(--ca-space-0-5);
    }

    .ca-rail__bottom-sep {
      width: var(--ca-space-7);
      height: var(--ca-border-width);
      background: var(--ca-outline-subtle);
      margin-bottom: var(--ca-space-1-5);
    }
}
</style>
