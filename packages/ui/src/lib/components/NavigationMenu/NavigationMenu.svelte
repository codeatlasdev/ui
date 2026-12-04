<script lang="ts">
  import type { Snippet } from 'svelte';
  import { setContext } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { rovingFocus } from '../../primitives/index.js';
  import { inSafeTriangle, NAVMENU_CONTEXT, type NavMenuContext, type Point } from './navmenu-context.js';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
    class?: string;
    /** `NavigationMenuItem`s (a button with a panel) and `NavigationMenuLink`s (a plain link). */
    children?: Snippet;
    /** Milliseconds the pointer must rest on an item's button before its panel opens. Moving between items while one is open switches at once. */
    openDelay?: number;
    /** Milliseconds a panel stays open after the pointer leaves, so it can cross into it. */
    closeDelay?: number;
    /**
     * Where a panel opened from the keyboard (Enter, Space) puts focus: on its button (default, the
     * disclosure pattern) or on its first link. ArrowDown always goes to the first link.
     */
    focusOnOpen?: 'trigger' | 'first';
    /**
     * `pill` draws the list as one rounded bar centered in its container, and opens every panel centered under
     * the whole bar (the same place for each group, always inside the window) instead of under its own button.
     */
    variant?: 'default' | 'pill';
    /**
     * `current` shows the text of the current group only; the other top-level items with an icon show the icon
     * (their text stays their accessible name). For a bar that runs out of room on a mid-size window:
     * switch it from the width your bar runs out of room at. Default `all`.
     */
    labels?: 'all' | 'current';
  }

  let {
    class: className = '',
    children,
    openDelay = 150,
    closeDelay = 250,
    focusOnOpen = 'trigger',
    labels = 'all',
    variant = 'default',
    ...rest
  }: Props = $props();

  // Three states, no clock (#1078): closed, open by hover (provisional: leaving closes it) and pinned
  // (a click, a tap or a key: only a click on its button, a press outside, Escape or a link closes it).
  let openId = $state<string | null>(null);
  let pinned = $state(false);
  let switching = $state(false);
  let list = $state<HTMLElement | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** The safe triangle toward the open panel: the exit point and the panel's two near corners. */
  let aiming: { from: Point; a: Point; b: Point } | null = null;
  const inAim = (p: Point) => !!aiming && inSafeTriangle(p, aiming.from, aiming.a, aiming.b);
  function stopAim() {
    aiming = null;
    document.removeEventListener('pointermove', onAimMove);
  }
  function onAimMove(e: PointerEvent) {
    // Heading for the panel: no close is armed while the pointer stays in the triangle, however slow
    // the hand (a pause is not a change of mind). Leaving the triangle arms the usual close delay.
    if (inAim({ x: e.clientX, y: e.clientY })) clearTimeout(timer);
    else {
      stopAim();
      closeLater();
    }
  }

  function closeLater() {
    clearTimeout(timer);
    if (openId === null || pinned) return;
    if (closeDelay <= 0) openId = null;
    else timer = setTimeout(() => (openId = null), closeDelay);
  }

  function set(id: string | null, pin = false) {
    clearTimeout(timer);
    stopAim();
    // Confirming the open panel (a click after a hover) keeps what it was: a switch stays a switch.
    if (id !== openId) switching = openId !== null && id !== null;
    openId = id;
    pinned = id !== null && pin;
  }

  // One tab stop for the top level; arrows, Home and End move between buttons and links without opening.
  $effect(() => {
    if (list) return rovingFocus(list, { selector: '[data-ca-navmenu-item]', orientation: 'horizontal' });
  });
  $effect(() => () => {
    clearTimeout(timer);
    stopAim();
  });

  setContext<NavMenuContext>(NAVMENU_CONTEXT, {
    get openId() {
      return openId;
    },
    get pinned() {
      return pinned;
    },
    get focusOnOpen() {
      return focusOnOpen;
    },
    get variant() {
      return variant;
    },
    get labels() {
      return labels;
    },
    get panelAnchor() {
      return variant === 'pill' ? list : null;
    },
    get switching() {
      return switching;
    },
    set,
    enter(id, at) {
      if (openId === id) {
        clearTimeout(timer);
        return true;
      }
      // Crossing a neighbour on the way to the open panel is not a request for the neighbour.
      if (at && openId !== null && inAim(at)) return false;
      clearTimeout(timer);
      stopAim();
      // A switch while a panel is open is a hover open: provisional, so the click that may follow
      // pins it instead of closing what just appeared under the cursor.
      if (openId !== null || openDelay <= 0) set(id);
      else timer = setTimeout(() => set(id), openDelay);
      return true;
    },
    leave: closeLater,
    keep() {
      clearTimeout(timer);
      stopAim();
    },
    aim(from, panel) {
      if (pinned || openId === null) return;
      // The panel opens below its button: its top corners face it.
      aiming = { from, a: { x: panel.left, y: panel.top }, b: { x: panel.right, y: panel.top } };
      // The leave just armed the close: the triangle holds it from the first move toward the panel.
      document.addEventListener('pointermove', onAimMove);
    },
  });
</script>

<nav {...rest} class="ca-navmenu {className}" data-variant={variant} data-labels={labels === 'current' ? 'current' : undefined}>
  <ul bind:this={list} class="ca-navmenu__list">
    {@render children?.()}
  </ul>
</nav>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-navmenu__list) {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--ca-space-1);
      list-style: none;
      margin: 0;
      padding: 0;
    }
    /* The pill: one rounded bar, centered in the space it is given. Narrower than its items, it scrolls inside
       itself instead of widening the page (#1744); the panels live in the top layer, so nothing is clipped. */
    :global(.ca-navmenu[data-variant='pill']) {
      display: flex;
      justify-content: safe center;
      min-width: 0;
    }
    :global(.ca-navmenu[data-variant='pill'] .ca-navmenu__list) {
      flex-wrap: nowrap;
      max-width: 100%;
      overflow-x: auto;
      scrollbar-width: none;
      padding: var(--ca-space-1);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-surface-overlay);
      box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle);
    }
    /* No scrollbar, so the edge that still hides groups fades, as a wide table's does (#1750): the shared scroll cue of
       prose.css (`ca-scroll-cue`, core.css). With every group in view the timeline is inactive and nothing fades. */
    @supports (animation-timeline: scroll()) {
      :global(.ca-navmenu[data-variant='pill'] .ca-navmenu__list) {
        mask-image: linear-gradient(to right, transparent, Canvas var(--ca-scroll-fade-start), Canvas calc(100% - var(--ca-scroll-fade-end)), transparent);
        animation: ca-scroll-cue linear both;
        animation-timeline: scroll(self inline);
      }
    }
    /* labels="current": the other items' text gets `.ca-sr-only` (see NavigationMenuItem/Link); the chevron goes too. */
    :global(.ca-navmenu[data-labels='current'] .ca-navmenu__list > .ca-navmenu__entry > :not([data-current]) .ca-navmenu__chevron) {
      display: none;
    }
}
</style>
