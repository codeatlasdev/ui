<script lang="ts">
  /**
   * ScrollRow: a horizontal strip that scrolls on its own, for pills, chips, saved views and filters.
   * It owns the layout contract, so items cannot overlap by construction: the inner track is
   * `width: max-content` and nothing inside it shrinks (every child and every `ScrollRowGroup` has
   * `flex-shrink: 0`). Where more content is hidden the edge fades (`fade`, on by default), and the item
   * marked `aria-pressed="true"` or `aria-current` is scrolled into view when it changes. Any interactive
   * child keeps its whole 44px touch area on a coarse pointer, and its focus ring is not clipped.
   *
   *   <ScrollRow label="Views">
   *     <ScrollRowGroup><Chip label="All" selected onclick={…} /></ScrollRowGroup>
   *     <ScrollRowDivider />
   *     <ScrollRowGroup label="Lists">…</ScrollRowGroup>
   *   </ScrollRow>
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { revealInStrip } from '../../utils/reveal-in-strip.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-label'> {
    /** Accessible name of the strip ("Saved views"). */
    label: string;
    /** Fade the edge(s) that still have items to scroll to. On by default; it only shows while items are hidden. */
    fade?: boolean;
    /** Height of the row's items, for the touch room: `md` is the md chip, `sm` the sm one. Override with `--ca-scroll-row-h`. */
    size?: 'sm' | 'md';
    class?: string;
    children?: Snippet;
  }

  let { label, fade = true, size = 'md', class: className = '', children, onscroll, onfocusin, ...rest }: Props = $props();

  let strip = $state<HTMLElement>();
  // Which edge(s) hide more items: "start" | "end" | "both"; undefined when everything fits.
  let hidden = $state<'start' | 'end' | 'both'>();

  const ACTIVE = '[aria-pressed="true"], [aria-current]:not([aria-current="false"])';

  function measure() {
    if (!strip) return;
    const max = strip.scrollWidth - strip.clientWidth;
    // Sub-pixel scroll positions: treat < 1px as the edge.
    const atStart = Math.abs(strip.scrollLeft) < 1;
    const atEnd = Math.abs(strip.scrollLeft) > max - 1;
    hidden = max < 1 ? undefined : atStart ? 'end' : atEnd ? 'start' : 'both';
  }

  // Reveal the active item once on mount, then whenever an item becomes active or current.
  function revealActive(node: HTMLElement) {
    const first = node.querySelector<HTMLElement>(ACTIVE);
    if (first) revealInStrip(node, first);
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as HTMLElement;
        if (el.matches(ACTIVE)) {
          revealInStrip(node, el);
          return;
        }
      }
    });
    mo.observe(node, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current'] });
    return () => mo.disconnect();
  }

  $effect(() => {
    if (!strip || !fade) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(strip);
    // The track grows and shrinks with its items, not with the strip.
    if (strip.firstElementChild) ro.observe(strip.firstElementChild);
    return () => ro.disconnect();
  });
</script>

<div
  {...rest}
  bind:this={strip}
  role="group"
  aria-label={label}
  class="ca-scroll-row {className}"
  data-size={size}
  data-fade={fade ? hidden : undefined}
  data-gutter={fade ? '' : undefined}
  onscroll={(e) => {
    if (fade) measure();
    onscroll?.(e);
  }}
  onfocusin={(e) => {
    // A focused item is revealed too (keyboard Tab through a strip wider than the box).
    if (strip && e.target instanceof HTMLElement && e.target !== strip) revealInStrip(strip, e.target);
    onfocusin?.(e);
  }}
  {@attach revealActive}
>
  <div class="ca-scroll-row__track">{@render children?.()}</div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-scroll-row {
      /* Height of the row's items, for the touch room below (the md chip height; `size="sm"` the sm one). */
      --ca-scroll-row-h: var(--ca-space-7);
      /* Room a focus ring needs outside an item: a scroller clips on every side. */
      --ca-scroll-row-ring: calc(var(--ca-border-width-focus) + var(--ca-focus-ring-offset));
      --ca-scroll-row-room: var(--ca-scroll-row-ring);
      /* Fade width, and the gutter a revealed item keeps from the edge so it never sits under the mask. */
      --ca-scroll-row-fade: var(--ca-space-6);
      box-sizing: border-box;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
      /* No scroll snapping: after a programmatic reveal it re-snapped to the nearest item and pulled the
         revealed one back under the edge (#1076). */
      /* The scroller reserves the room of the focus ring and of the touch hit area (a scroller clips and
         hit-tests only inside its padding box) and cancels it with a negative margin: the row keeps the
         height of its items. */
      padding: var(--ca-scroll-row-room);
      margin: calc(-1 * var(--ca-scroll-row-room));
    }
    .ca-scroll-row[data-size='sm'] { --ca-scroll-row-h: var(--ca-space-5); }
    .ca-scroll-row::-webkit-scrollbar { display: none; }

    @media (pointer: coarse) {
      .ca-scroll-row {
        --ca-scroll-row-room: max(var(--ca-scroll-row-ring), calc((var(--ca-touch-target) - var(--ca-scroll-row-h)) / 2));
      }
    }

    /* The layout contract: the track is as wide as its content (never narrower than the strip), and
       nothing inside it shrinks, so no item can leave its group's box or sit on top of the next one. */
    .ca-scroll-row__track {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1-5);
      width: max-content;
      min-width: 100%;
      box-sizing: border-box;
    }
    .ca-scroll-row__track > :global(*) { flex-shrink: 0; }

    .ca-scroll-row[data-gutter] { scroll-padding-inline: var(--ca-scroll-row-fade); }
    .ca-scroll-row[data-fade='end'] {
      -webkit-mask-image: linear-gradient(to right, Canvas calc(100% - var(--ca-scroll-row-fade)), transparent);
      mask-image: linear-gradient(to right, Canvas calc(100% - var(--ca-scroll-row-fade)), transparent);
    }
    .ca-scroll-row[data-fade='start'] {
      -webkit-mask-image: linear-gradient(to left, Canvas calc(100% - var(--ca-scroll-row-fade)), transparent);
      mask-image: linear-gradient(to left, Canvas calc(100% - var(--ca-scroll-row-fade)), transparent);
    }
    .ca-scroll-row[data-fade='both'] {
      -webkit-mask-image: linear-gradient(to right, transparent, Canvas var(--ca-scroll-row-fade), Canvas calc(100% - var(--ca-scroll-row-fade)), transparent);
      mask-image: linear-gradient(to right, transparent, Canvas var(--ca-scroll-row-fade), Canvas calc(100% - var(--ca-scroll-row-fade)), transparent);
    }
}
</style>
