<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { rovingFocus } from '../../primitives/index.js';
  import { revealInStrip } from '../../utils/reveal-in-strip.js';
  import { getTabsContext } from './tabs-context.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
    /** Fade the edge(s) that still have tabs to scroll to, so the strip reads as scrollable. On by default: it
     *  only shows while tabs are hidden (#1292); `fade={false}` turns it off. */
    fade?: boolean;
    class?: string;
    children?: Snippet;
  }

  let { fade = true, class: className = '', children, onscroll, onfocusin, ...rest }: Props = $props();

  const tabs = getTabsContext();

  let list = $state<HTMLElement>();
  // Which edge(s) hide more tabs: "start" | "end" | "both"; undefined when everything fits.
  let hidden = $state<'start' | 'end' | 'both'>();

  // Arrow keys / Home / End move focus among enabled tabs; focus selects (automatic activation,
  // handled by each trigger's onfocus).
  function roving(node: HTMLElement) {
    return rovingFocus(node, { selector: '.ca-tabs-trigger', orientation: tabs.orientation });
  }

  function measure() {
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    // Sub-pixel scroll positions: treat < 1px as the edge.
    const atStart = Math.abs(list.scrollLeft) < 1;
    const atEnd = Math.abs(list.scrollLeft) > max - 1;
    hidden = max < 1 ? undefined : atStart ? 'end' : atEnd ? 'start' : 'both';
  }

  // Keep a trigger in view: the selected one when the value changes, the focused one on focus (focus and
  // selection can differ: a disabled neighbour, focus restored by a dialog). Scrolls only the strip (never
  // an ancestor or the window, unlike scrollIntoView) and never moves focus. The gutter is the strip's
  // `scroll-padding-inline`, the fade width while an edge is faded, so a revealed tab never sits under the
  // mask (#1076).
  function reveal(target?: HTMLElement | null) {
    if (!list) return;
    const el = target ?? list.querySelector<HTMLElement>('.ca-tabs-trigger[data-state="active"]');
    if (!el) return;
    revealInStrip(list, el);
  }

  $effect(() => {
    tabs.value;
    reveal();
  });

  $effect(() => {
    if (!list || !fade) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  });
</script>

<div
  {...rest}
  bind:this={list}
  role="tablist"
  id={tabs.ids.part('list')}
  aria-orientation={tabs.orientation}
  data-orientation={tabs.orientation}
  data-sizing={tabs.sizing === 'equal' ? 'equal' : undefined}
  data-variant={tabs.variant}
  data-fill={tabs.fill ? '' : undefined}
  data-fade={fade ? hidden : undefined}
  class="ca-tabs-list {className}"
  data-ca-blur={tabs.variant === 'line' ? undefined : 'ultra-thin'}
  onscroll={(e) => {
    if (fade) measure();
    onscroll?.(e);
  }}
  onfocusin={(e) => {
    const t = e.target as HTMLElement;
    if (t.matches?.('.ca-tabs-trigger')) reveal(t);
    onfocusin?.(e);
  }}
  {@attach roving}
>
  {@render children?.()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Intrinsic width (a pill hugging its tabs) that never outgrows the column: past that it
       scrolls on its own with the scrollbar hidden. */
    :global(.ca-tabs-list) {
      display: flex;
      flex-direction: row;
      align-items: center;
      align-self: flex-start;
      gap: var(--ca-space-0-5);
      padding: var(--ca-space-1);
      box-sizing: border-box;
      max-width: 100%;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
      /* No scroll snapping: after a programmatic reveal it re-snapped to the nearest tab start and pulled
         the focused tab back under the edge (#1076). */
      scroll-padding-inline: var(--ca-space-1);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-tabs-list-bg, var(--ca-glass-tint-ultra-thin));
      border: var(--ca-border-width) solid var(--ca-tabs-list-border-color, var(--ca-glass-border));
    }

    /* line: a bare strip with one hairline under it; each tab draws its own underline on top of it. */
    :global(.ca-tabs-list[data-variant='line']) {
      gap: var(--ca-space-1);
      padding: 0;
      border: none;
      border-radius: 0;
      background: transparent;
      box-shadow: inset 0 calc(-1 * var(--ca-border-width)) 0 var(--ca-outline-subtle);
    }

    /* fill: the list spans the container; the hairline (a box-shadow on the list) spans with it. */
    :global(.ca-tabs-list[data-fill]) {
      align-self: stretch;
    }

    /* Equal widths while every label fits its share; a longer one keeps its width and the row scrolls. */
    :global(.ca-tabs-list[data-sizing='equal'] > *) {
      flex: 1 0 0;
      min-width: max-content;
    }

    :global(.ca-tabs-list[data-orientation='vertical']) {
      flex: none;
      flex-direction: column;
      align-items: stretch;
      align-self: flex-start;
      width: var(--ca-tabs-side-width, calc(var(--ca-space-unit) * 56));
      max-width: 40%;
      overflow: visible;
      border-radius: var(--ca-radius-lg);
      box-shadow: none;
    }

    :global(.ca-tabs-list::-webkit-scrollbar) {
      display: none;
    }

    :global(.ca-tabs-list > *) {
      flex-shrink: 0;
    }

    /* Touch: 2px between triggers read as one block on a phone (#1292). */
    @media (pointer: coarse) {
      :global(.ca-tabs-list) {
        gap: var(--ca-space-1);
      }
    }

    /* While an edge is faded the reveal gutter is the fade width, so a revealed or focused tab never sits
       under the mask (#1076). --ca-tabs-scroll-gutter overrides it. */
    :global(.ca-tabs-list[data-fade]) {
      scroll-padding-inline: var(--ca-tabs-scroll-gutter, var(--ca-space-8));
    }
    :global(.ca-tabs-list[data-fade='end']) {
      -webkit-mask-image: linear-gradient(to right, Canvas calc(100% - var(--ca-space-8)), transparent);
      mask-image: linear-gradient(to right, Canvas calc(100% - var(--ca-space-8)), transparent);
    }
    :global(.ca-tabs-list[data-fade='start']) {
      -webkit-mask-image: linear-gradient(to left, Canvas calc(100% - var(--ca-space-8)), transparent);
      mask-image: linear-gradient(to left, Canvas calc(100% - var(--ca-space-8)), transparent);
    }
    :global(.ca-tabs-list[data-fade='both']) {
      -webkit-mask-image: linear-gradient(to right, transparent, Canvas var(--ca-space-8), Canvas calc(100% - var(--ca-space-8)), transparent);
      mask-image: linear-gradient(to right, transparent, Canvas var(--ca-space-8), Canvas calc(100% - var(--ca-space-8)), transparent);
    }
}
</style>
