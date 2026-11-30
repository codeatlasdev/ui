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
  }

  let { class: className = '', children, openDelay = 150, closeDelay = 250, focusOnOpen = 'trigger', ...rest }: Props = $props();

  // Three states, no clock (#1078): closed, open by hover (provisional: leaving closes it) and pinned
  // (a click, a tap or a key: only a click on its button, a press outside, Escape or a link closes it).
  let openId = $state<string | null>(null);
  let pinned = $state(false);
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

<nav {...rest} class="ca-navmenu {className}">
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
}
</style>
