<script lang="ts">
  // A thin top bar for navigations that take time, for any router: `pending` says when one is under way
  // (#1885; `NavigationProgress` in `/kit` drives it from SvelteKit's `navigating`). It appears only after
  // `delay` ms: a navigation that finishes first never flashes a bar. `mode="determinate"` adds a real value: it
  // trickles toward 94 %, jumps to 100 % when the navigation ends, holds, then fades (`data-phase`).
  import type { RouteProgressOptions } from './route-progress.js';
  import { untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { spinner } from '../../i18n/groups/spinner.js';
  import { Trickle } from './trickle.svelte.js';
  const t = useMessages(spinner);

  interface Props extends RouteProgressOptions {
    /** A navigation is under way: your router sets it when one starts and clears it when the page is ready. */
    pending: boolean;
  }

  let {
    pending: active,
    mode = 'indeterminate',
    delay = 120,
    delayMs,
    trickleMs = 180,
    holdMs = 160,
    fadeMs = 300,
    label,
    class: className = '',
    ...rest
  }: Props = $props();

  const trickle = new Trickle(() => ({ delay: delayMs ?? delay, trickleMs, holdMs, fadeMs }));
  let determinate = $derived(mode === 'determinate');
  let visible = $state(false);

  $effect(() => {
    if (!determinate) return;
    const on = active;
    untrack(() => (on ? trickle.begin() : trickle.finish()));
    return trickle.clear;
  });

  $effect(() => {
    if (determinate) return;
    if (!active) {
      visible = false;
      return;
    }
    const timer = setTimeout(() => (visible = true), delayMs ?? delay);
    return () => clearTimeout(timer);
  });

  let phase = $derived(trickle.phase);
  let value = $derived(trickle.value);
  let shown = $derived(determinate ? phase !== 'idle' : visible);
  // Lets CSS and other UI react to a pending navigation (`html[data-ca-navigating]`).
  let marked = $derived(determinate ? phase === 'trickle' : visible);

  $effect(() => {
    if (!marked) return;
    const root = document.documentElement;
    root.setAttribute('data-ca-navigating', '');
    return () => root.removeAttribute('data-ca-navigating');
  });
</script>

<div {...rest}
  class="ca-nav-progress {className}"
  data-ca-nav-progress
  data-mode={mode}
  data-phase={determinate ? phase : undefined}
  style:--ca-nav-progress-value={determinate ? value : undefined}
  style:--ca-nav-progress-fade={determinate ? `${fadeMs}ms` : undefined}
  hidden={!shown}
>
  <div
    class="ca-nav-progress__bar"
    role="progressbar"
    aria-label={label ?? t().spinner.label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={determinate ? Math.round(value * 100) : undefined}
  ></div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-nav-progress {
      position: fixed;
      inset: 0 0 auto 0;
      z-index: var(--ca-z-snackbar);
      block-size: var(--ca-space-1);
      overflow: hidden;
      pointer-events: none;
    }
    .ca-nav-progress[hidden] { display: none; }
    .ca-nav-progress__bar {
      position: absolute;
      inset-block: 0;
      inline-size: 40%;
      background: var(--ca-brand-main);
      border-radius: var(--ca-radius-pill);
      animation: ca-nav-progress var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }
    @keyframes ca-nav-progress {
      from { inset-inline-start: -40%; }
      to { inset-inline-start: 100%; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-nav-progress__bar { inline-size: 100%; inset-inline-start: 0; animation: none; opacity: var(--ca-nav-progress-bar-opacity, 0.6); }
    }
    :global(:root[data-ca-perf="low"]) .ca-nav-progress__bar { inline-size: 100%; inset-inline-start: 0; animation: none; opacity: var(--ca-nav-progress-bar-opacity, 0.6); }
    .ca-nav-progress[data-mode='determinate'] .ca-nav-progress__bar {
      inline-size: calc(var(--ca-nav-progress-value, 0) * 100%);
      inset-inline-start: 0;
      animation: none;
      opacity: 1;
      transition: inline-size calc(var(--ca-duration-base) * var(--ca-paint-scale, 1)) var(--ca-ease-decelerate);
    }
    .ca-nav-progress[data-phase='fade'] {
      opacity: 0;
      transition: opacity calc(var(--ca-nav-progress-fade) * var(--ca-paint-scale, 1)) var(--ca-ease-standard);
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-nav-progress[data-mode='determinate'] .ca-nav-progress__bar,
      .ca-nav-progress[data-phase='fade'] { transition: none; }
    }
    :global(:root[data-ca-perf="low"]) .ca-nav-progress[data-mode='determinate'] .ca-nav-progress__bar { transition: none; }
    @media (forced-colors: active) {
      .ca-nav-progress__bar { background: Highlight; }
    }
}
</style>
