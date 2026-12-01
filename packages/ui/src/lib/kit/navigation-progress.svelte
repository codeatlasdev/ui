<script lang="ts">
  // A thin top bar for client-side navigations that take time. Reads `navigating` from
  // `$app/state`, so it lives in `/kit` (the rest of the package is router-agnostic).
  // It appears only after `delay` ms: a navigation that finishes first never flashes a bar.
  // `mode="determinate"` adds a real value: it trickles toward 94 %, jumps to 100 % when the
  // navigation ends, holds, then fades (`data-phase`: idle, trickle, done, fade).
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { navigating } from '$app/state';
  import { useMessages } from '../i18n/state.svelte.js';
  import { spinner } from '../i18n/groups/spinner.js';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  const t = useMessages(spinner);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'hidden'> {
    /** `indeterminate` slides a segment (default). `determinate` trickles a value, completes, holds and fades. */
    mode?: 'indeterminate' | 'determinate';
    /** Wait this long (ms) before showing the bar; faster navigations show nothing. */
    delay?: number;
    /** Same as `delay`, named with its unit for `mode="determinate"`; wins when both are set. */
    delayMs?: number;
    /** Determinate: ms between trickle steps. */
    trickleMs?: number;
    /** Determinate: ms the bar rests at 100 % once the navigation ends. */
    holdMs?: number;
    /** Determinate: ms of the fade-out after the hold. Instant under reduced motion. */
    fadeMs?: number;
    /** Accessible name. Defaults to a localised "Loading…". */
    label?: string;
    class?: string;
  }

  let {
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

  const CEILING = 0.94;
  const START = 0.08;
  // Each trickle step covers this share of what is left up to the ceiling (the bar slows as it nears it).
  const STEP = 0.25;

  let active = $derived(navigating.to !== null);
  let determinate = $derived(mode === 'determinate');

  let visible = $state(false);
  let phase = $state<'idle' | 'trickle' | 'done' | 'fade'>('idle');
  let value = $state(0);
  let timers: ReturnType<typeof setTimeout>[] = [];
  let ticker: ReturnType<typeof setInterval> | undefined;

  function clear() {
    for (const id of timers) clearTimeout(id);
    timers = [];
    clearInterval(ticker);
    ticker = undefined;
  }

  function begin() {
    clear();
    phase = 'idle';
    value = 0;
    timers.push(
      setTimeout(() => {
        phase = 'trickle';
        value = START;
        ticker = setInterval(() => {
          value += (CEILING - value) * STEP;
        }, trickleMs);
      }, delayMs ?? delay)
    );
  }

  function finish() {
    const trickling = phase === 'trickle';
    clear();
    if (!trickling) {
      phase = 'idle';
      return;
    }
    value = 1;
    phase = 'done';
    timers.push(
      setTimeout(() => {
        // Under reduced motion there is nothing to fade: the bar leaves once the hold is over.
        if (reducedMotion.value || fadeMs <= 0) {
          phase = 'idle';
          value = 0;
          return;
        }
        phase = 'fade';
        timers.push(
          setTimeout(() => {
            phase = 'idle';
            value = 0;
          }, fadeMs)
        );
      }, holdMs)
    );
  }

  $effect(() => {
    if (!determinate) return;
    const on = active;
    untrack(() => (on ? begin() : finish()));
    return clear;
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

  let shown = $derived(determinate ? phase !== 'idle' : visible);
  // Lets CSS and other UI react to a pending navigation (`html[data-ca-navigating]`).
  let pending = $derived(determinate ? phase === 'trickle' : visible);

  $effect(() => {
    if (!pending) return;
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
      .ca-nav-progress__bar { inline-size: 100%; inset-inline-start: 0; animation: none; opacity: 0.6; }
    }
    :global(:root[data-ca-perf="low"]) .ca-nav-progress__bar { inline-size: 100%; inset-inline-start: 0; animation: none; opacity: 0.6; }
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
