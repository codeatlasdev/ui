<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { splashScreen } from '../../i18n/groups/splashScreen.js';
  const t = useMessages(splashScreen);

  /**
   * SplashScreen: a full-viewport brand screen shown while the app shell boots.
   *
   * It is a `role="status"` region named "Loading…". It leaves once `ready` and `routeReady` are true AND it has
   * been visible for `minDuration`, so a fast boot never flashes it for one frame (pairs with `LoadingBoundary`,
   * which does the same for content). Once gone it stays gone: `ready` flipping back, a route change or a
   * re-render never brings it back (a latch per instance), and the node is never remounted.
   *
   * Leaving: without `target` it vanishes. With `target` (a selector, usually `[data-ca-mark-target]` on the logo
   * of the shell) the logo flies there over `flightMs` (centre on centre) while the background fades; the first
   * VISIBLE match is the target (a copy hidden by CSS is skipped); it is invisible until the logo lands. No target, or `prefers-reduced-motion`,
   * and it fades for 180 ms with no transform.
   *
   * Skipped (nothing renders, `ondone` fires at once): `seeded`, or `<html data-ca-seeded>` (`seededHead()` from
   * `/kit`, `restoreUser()` from `/state`): the app opens on the cached data of the signed-in person (#1114). Under
   * `prefers-reduced-motion: reduce` it is skipped too, unless `target` is set (then it fades).
   *
   *   <SplashScreen ready={session.loaded} minDuration={600} target="[data-ca-mark-target]" ondone={() => (booted = true)}>
   *     {#snippet logo()}<Wordmark />{/snippet}
   *   </SplashScreen>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    /** Brand mark shown in the middle. */
    logo?: Snippet;
    /** The app has finished booting. The splash waits for it, then for `minDuration`. */
    ready?: boolean;
    /** The first route has its content: the splash also waits for it. */
    routeReady?: boolean;
    /** Minimum time (ms) the splash stays, counted from when it first shows. */
    minDuration?: number;
    /** CSS selector of the element the logo flies to when the splash leaves. Unset: it vanishes. */
    target?: string;
    /** Duration (ms) of the flight to `target`. */
    flightMs?: number;
    /** The session is remembered: the splash does not render (server and client alike) and `ondone` fires at once. */
    seeded?: boolean;
    /** Accessible name. Defaults to a localised "Loading…". */
    label?: string;
    /** Called once the splash is gone (or was skipped). */
    ondone?: () => void;
    class?: string;
  }

  let {
    logo,
    ready = true,
    routeReady = true,
    minDuration = 600,
    target,
    flightMs = 420,
    seeded = false,
    label,
    ondone,
    class: className = '',
    ...rest
  }: Props = $props();

  const FADE_MS = 180;
  const FLIGHT_EASE = 'cubic-bezier(.22,.9,.2,1)';

  // The server and the first client render keep the splash mounted (no hydration mismatch); the
  // effect below then removes it for a user who asked for reduced motion. A `seeded` splash is not
  // rendered on either side, so the prop is read once.
  let gone = $state(untrack(() => seeded));
  let minElapsed = $state(false);
  let leaving = $state<'flight' | 'fade' | null>(null);
  let finished = false;
  let root: HTMLElement | undefined = $state();
  let logoEl: HTMLElement | undefined = $state();
  /** Holds the landing target invisible while the logo flies to it; cancelling gives it back as it was. */
  let cover: Animation | undefined;
  $effect(() => () => cover?.cancel());

  function finish() {
    if (finished) return;
    finished = true;
    cover?.cancel();
    gone = true;
    ondone?.();
  }

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The first element matching `selector` that is rendered: a copy hidden by CSS or with no box is skipped. */
  function visibleTarget(selector: string): HTMLElement | undefined {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (root?.contains(el)) continue;
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0 && (el.checkVisibility?.({ visibilityProperty: true }) ?? true)) return el;
    }
  }

  function leave() {
    if (finished || leaving) return;
    if (!target || !root || typeof root.animate !== 'function') return finish();
    const to = !reduced() && logoEl ? visibleTarget(target) : undefined;
    if (to && logoEl) {
      const from = logoEl.getBoundingClientRect();
      const end = to.getBoundingClientRect();
      const dx = end.left + end.width / 2 - (from.left + from.width / 2);
      const dy = end.top + end.height / 2 - (from.top + from.height / 2);
      const scale = Math.min(end.width / from.width, end.height / from.height);
      leaving = 'flight';
      const timing = { duration: flightMs, fill: 'forwards' as const };
      root.animate({ backgroundColor: 'transparent' }, { ...timing, easing: 'linear' });
      const fly = logoEl.animate(
        [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }],
        { ...timing, easing: FLIGHT_EASE }
      );
      fly.onfinish = finish;
      cover = to.animate({ opacity: [0, 0] }, { duration: flightMs, fill: 'forwards' });
    } else {
      leaving = 'fade';
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }).onfinish = finish;
    }
  }

  $effect(() => {
    // Reduced motion skips the splash, unless the app asked for a handoff to its logo (`target`): then it fades.
    if ((reduced() && !target) || seeded || document.documentElement.hasAttribute('data-ca-seeded')) finish();
  });

  $effect(() => {
    if (minDuration <= 0) {
      minElapsed = true;
      return;
    }
    const timer = setTimeout(() => (minElapsed = true), minDuration);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    if (ready && routeReady && minElapsed) leave();
  });
</script>

{#if !gone}
  <div {...rest}
    bind:this={root}
    class="ca-splash {className}"
    role="status"
    aria-label={label ?? t().splashScreen.label}
    data-leaving={leaving}
  >
    <div bind:this={logoEl} class="ca-splash__logo">
      {#if logo}{@render logo()}{/if}
    </div>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-splash {
      position: fixed;
      inset: 0;
      z-index: var(--ca-z-modal);
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--ca-canvas, var(--ca-surface-base));
      color: var(--ca-text-primary);
      animation: ca-splash-in calc(var(--ca-duration-base) * var(--ca-motion-scale)) var(--ca-ease-standard);
    }
    .ca-splash__logo {
      animation: ca-splash-pulse calc(var(--ca-splash-logo-duration, 1600ms) * var(--ca-motion-scale)) var(--ca-splash-logo-ease, ease-in-out) infinite;
    }
    .ca-splash[data-leaving] {
      pointer-events: none;
    }
    .ca-splash[data-leaving] .ca-splash__logo {
      animation: none;
    }
    @keyframes ca-splash-in { from { opacity: 0; } }
    @keyframes ca-splash-pulse {
      0%, 100% { opacity: 1; }
      50%      { opacity: 0.6; }
    }
}
</style>
