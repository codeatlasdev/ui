<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-label'> {
    /** Accessible name of the group ("Filter chats"). */
    label: string;
    /** Wrap onto several lines instead of scrolling sideways. No scroller, so nothing clips. */
    wrap?: boolean;
    /** Size of the chips in the row (their hit-area room is computed from it). Default `md`. */
    size?: 'sm' | 'md' | 'lg';
    /** Fade the edges where more chips are hidden. Ignored with `wrap`. */
    fade?: boolean;
    class?: string;
    children: Snippet;
  }

  let { label, wrap = false, size = 'md', fade = false, class: className = '', children, ...rest }: Props = $props();
</script>

<!-- A group of chips. The scroller reserves the vertical room of the chips' touch hit area itself (and
     cancels it with a negative margin), because a scroller clips and hit-tests only inside its padding box. -->
<div {...rest}
  class={['ca-chip-row', className, {
    'ca-chip-row--wrap': wrap, 'ca-chip-row--sm': size === 'sm', 'ca-chip-row--lg': size === 'lg', 'ca-chip-row--fade': fade && !wrap,
  }]}
  role="group"
  aria-label={label}
>
  {@render children()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-chip-row {
      /* Height of the row's chips, for the hit-area room below (the md chip height; `size="sm"` the sm one). */
      --ca-chip-row-h: var(--ca-space-7);
      display: flex;
      gap: var(--ca-space-1-5);
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }
    .ca-chip-row--sm { --ca-chip-row-h: var(--ca-space-5); }
    .ca-chip-row--lg { --ca-chip-row-h: var(--ca-touch-target); min-height: var(--ca-chip-row-h); }
    .ca-chip-row::-webkit-scrollbar { display: none; }
    .ca-chip-row > :global(*) { flex-shrink: 0; }
    /* The scroller clips on every side, so the ring is drawn inside the chip (#1229). Inside, it would
       touch the chip's own fill, which carries no contrast guarantee: a surface-coloured inset band
       (a two-tone ring, WCAG technique C40) keeps it against the surface it was solved for. */
    .ca-chip-row:not(.ca-chip-row--wrap) > :global(.ca-chip:focus-visible) {
      outline-offset: calc(var(--ca-border-width-focus) * -1);
      box-shadow: inset 0 0 0 calc(var(--ca-border-width-focus) * 2) var(--ca-surface-base);
    }

    .ca-chip-row--wrap { flex-wrap: wrap; overflow: visible; }

    /* Touch: the chips overhang by (touch target - chip height) / 2 above and below; give that room to the
       scroller and take it back from the layout so the row keeps the height of its chips. */
    @media (pointer: coarse) {
      .ca-chip-row:not(.ca-chip-row--wrap) {
        padding-block: max(0px, calc((var(--ca-touch-target) - var(--ca-chip-row-h)) / 2));
        margin-block: calc(-1 * max(0px, (var(--ca-touch-target) - var(--ca-chip-row-h)) / 2));
      }
    }

    .ca-chip-row--fade {
      -webkit-mask-image: linear-gradient(to right, transparent, Canvas var(--ca-space-3), Canvas calc(100% - var(--ca-space-6)), transparent);
      mask-image: linear-gradient(to right, transparent, Canvas var(--ca-space-3), Canvas calc(100% - var(--ca-space-6)), transparent);
    }
}
</style>
