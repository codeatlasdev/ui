<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Dnd } from '../../primitives/dnd.svelte.js';

  /** Other attributes go to the root `<p>`. */
  interface Props extends Omit<HTMLAttributes<HTMLParagraphElement>, 'class' | 'id'> {
    class?: string;
    /** The instance returned by `useDnd()`. */
    dnd: Dnd;
  }

  let { class: className = '', dnd, ...rest }: Props = $props();
</script>

<!--
  Render once next to the lists that use `dnd`. It holds the keyboard instructions (point a handle's
  aria-describedby at `dnd.instructionsId`) and the styles of the overlay, the drop indicator and the
  data-dnd-* states, so apps that never drag pay nothing for them.
-->
<p {...rest} id={dnd.instructionsId} class="ca-sr-only {className}">{dnd.instructions}</p>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-dnd-overlay) {
    position: fixed;
    inset: 0 auto auto 0;
    z-index: var(--ca-z-tooltip);
    margin: 0;
    pointer-events: none;
    opacity: var(--ca-dnd-overlay-opacity, 0.95);
    box-shadow: var(--ca-shadow-lg);
    cursor: grabbing;
    will-change: transform;
  }
  :global(.ca-dnd-indicator) {
    position: fixed;
    inset: 0 auto auto 0;
    z-index: var(--ca-z-tooltip);
    pointer-events: none;
    background: var(--ca-brand-fill);
    border-radius: var(--ca-radius-pill);
  }
  :global(.ca-dnd-indicator[data-axis="y"]) { height: var(--ca-border-width-strong); }
  :global(.ca-dnd-indicator[data-axis="x"]) { width: var(--ca-border-width-strong); }

  :global([data-dnd-item]) { touch-action: manipulation; }
  :global([data-dnd-item][data-dnd-pressing]) {
    touch-action: none;
    transform: scale(0.985);
    transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
  }
  /* The source stays fully legible (a dimmed one fails contrast and hides what is held). */
  :global([data-dnd-item][data-dnd-dragging]) {
    outline: var(--ca-border-width-strong) dashed var(--ca-outline-strong);
    outline-offset: -2px;
  }
  :global([data-dnd-zone][data-dnd-over]) {
    outline: var(--ca-border-width-strong) dashed var(--ca-brand-fill);
    outline-offset: -2px;
  }
  :global(html[data-dnd-active]) {
    cursor: grabbing;
    -webkit-user-select: none;
    user-select: none;
  }

  @media (prefers-reduced-motion: reduce) {
    :global([data-dnd-item][data-dnd-pressing]) { transform: none; transition: none; }
  }

  @media (forced-colors: active) {
    :global(.ca-dnd-indicator) { background: Highlight; forced-color-adjust: none; }
    :global(.ca-dnd-overlay) { border: var(--ca-border-width-strong) solid CanvasText; box-shadow: none; }
    :global([data-dnd-item][data-dnd-dragging]) { outline-color: CanvasText; }
    :global([data-dnd-zone][data-dnd-over]) { outline-color: Highlight; }
  }
}
</style>
