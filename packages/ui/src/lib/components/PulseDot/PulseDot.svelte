<script lang="ts">
  /**
   * PulseDot: a status dot whose ring pulses to say "live". The pulse runs only while the dot is on
   * screen and never under `prefers-reduced-motion`; the dot itself is the same box either way, so a row
   * never shifts. A named image ("Live", "Down"), unless `decorative` (the status is written beside it).
   *
   *   <PulseDot status="success" label="Live" />
   */
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
    status?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
    /** Accessible name; ignored when `decorative`. */
    label?: string;
    /** Hide it from assistive tech: the status is written beside it. */
    decorative?: boolean;
    /** Pulse the ring. Off draws the plain dot. @default true */
    pulse?: boolean;
    class?: string;
  }

  let { status = 'success', label, decorative = false, pulse = true, class: className = '', ...rest }: Props = $props();

  let node = $state<HTMLElement>();
  let visible = $state(false);
  // The animation is paused work when nobody sees it: watch the dot, and run only while it is in view.
  $effect(() => {
    if (!node || !pulse || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
    });
    io.observe(node);
    return () => io.disconnect();
  });
</script>

<span
  bind:this={node}
  {...rest}
  class="ca-pulse-dot {className}"
  data-status={status}
  data-pulse={pulse && visible ? '' : undefined}
  role={decorative ? undefined : 'img'}
  aria-label={decorative ? undefined : label}
  aria-hidden={decorative ? 'true' : undefined}
></span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-pulse-dot {
      --ca-pulse-color: var(--ca-semantic-success);
      position: relative;
      display: inline-block;
      flex-shrink: 0;
      box-sizing: border-box;
      inline-size: var(--ca-pulse-dot-size, 0.625rem);
      block-size: var(--ca-pulse-dot-size, 0.625rem);
      border-radius: var(--ca-radius-round, 50%);
      background: var(--ca-pulse-color);
    }
    .ca-pulse-dot[data-status="warning"] { --ca-pulse-color: var(--ca-semantic-warning); }
    .ca-pulse-dot[data-status="error"] { --ca-pulse-color: var(--ca-semantic-error); }
    .ca-pulse-dot[data-status="info"] { --ca-pulse-color: var(--ca-semantic-info); }
    .ca-pulse-dot[data-status="neutral"] { --ca-pulse-color: var(--ca-outline-control); }
    .ca-pulse-dot::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: var(--ca-pulse-color);
      opacity: 0;
      pointer-events: none;
    }
    /* Only transform and opacity change; one slow loop, and none while off screen or under reduced motion. */
    .ca-pulse-dot[data-pulse]::after {
      animation: ca-pulse-ring var(--ca-pulse-duration, 2s) var(--ca-ease-decelerate) infinite;
    }
    @keyframes ca-pulse-ring {
      from { opacity: 0.5; transform: scale(1); }
      to { opacity: 0; transform: scale(2.6); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-pulse-dot[data-pulse]::after { animation: none; }
    }
    @media (forced-colors: active) {
      .ca-pulse-dot { forced-color-adjust: none; background: Highlight; }
    }
}
</style>
