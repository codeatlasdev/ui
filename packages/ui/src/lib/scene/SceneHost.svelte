<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import { untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { perf } from '../stores/perf.svelte.js';
  import { pageVisibility } from '../stores/visibility.svelte.js';

  /**
   * SceneHost: a decorative WebGL scene that costs nothing where it is not worth it (#746). The
   * `fallback` (a static CSS sphere, a gradient, an image) paints at once and stays for good on a device
   * that fails the gate (`perf.allowHeavyEffects`: reduced motion, data saver, a weak device, no WebGL).
   * Where the gate passes, the `scene` chunk is requested once the host is visible, the page is not
   * hidden and `hold` is not `true`; the scene receives `{ paused }` and should stop its loop while it is `true`.
   *
   * <SceneHost scene={() => import('./Globe.svelte')} hold={!loaded}>
   *   {#snippet fallback()}<div class="sphere"></div>{/snippet}
   * </SceneHost>
   *
   * On a work screen, where the scene decorates content the person came for, pass `hold` until that
   * content answers: the chunk then waits `holdDelay` more, so it never competes with the first paint.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** Loads the scene component: `() => import('./Globe.svelte')`. Called at most once while the gate holds. */
    scene: () => Promise<{ default: Component<any> }>;
    /** Props for the scene, besides `paused`. */
    sceneProps?: Record<string, unknown>;
    /** Static stand-in, shown until the scene is live and for good where the gate fails. */
    fallback?: Snippet;
    /**
     * `true` keeps the chunk from being requested, even visible. Release it when the useful content has
     * loaded. Leave it `undefined` for a screen where the scene is the content (a login).
     */
    hold?: boolean;
    /** Milliseconds to wait after `hold` is released before requesting the chunk. */
    holdDelay?: number;
    /** Margin around the viewport inside which the host counts as visible, for the observer. */
    rootMargin?: string;
    /** Overrides the gate. Default: `perf.allowHeavyEffects`. */
    allow?: boolean;
    class?: string;
  }
  let {
    scene,
    sceneProps = {},
    fallback,
    hold,
    holdDelay = 400,
    rootMargin = '200px',
    allow,
    class: className = '',
    ...rest
  }: Props = $props();

  let host = $state<HTMLElement | null>(null);
  let inView = $state(false);
  let Scene = $state.raw<Component<any> | null>(null);
  let failed = $state(false);
  let requested = false;
  let wasHeld = false;

  const allowed = $derived(allow ?? perf.allowHeavyEffects);
  const paused = $derived(!inView || !pageVisibility.visible);
  const phase = $derived(Scene && allowed ? 'live' : failed ? 'failed' : 'fallback');

  $effect(() => pageVisibility.init());

  $effect(() => {
    if (!host || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) inView = e.isIntersecting;
    }, { rootMargin });
    io.observe(host);
    return () => io.disconnect();
  });

  // The gate: allowed, visible and not held. A held host that is released waits `holdDelay` first.
  $effect(() => {
    if (hold === true) wasHeld = true;
    if (!allowed || !inView || hold === true || requested) return;
    const delay = wasHeld ? holdDelay : 0;
    const start = () => {
      requested = true;
      scene().then(
        (m) => (Scene = m.default),
        () => (failed = true)
      );
    };
    if (delay <= 0) return untrack(start);
    const id = setTimeout(start, delay);
    return () => clearTimeout(id);
  });
</script>

<div {...rest} bind:this={host} class="ca-scene-host {className}" data-state={phase} data-paused={paused ? '' : undefined}>
  {#if Scene && allowed}
    <Scene {...sceneProps} {paused} />
  {:else}
    {@render fallback?.()}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-scene-host {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: clip;
    }
    .ca-scene-host > :global(*) { max-width: 100%; max-height: 100%; }
}
</style>
