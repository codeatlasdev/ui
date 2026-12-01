<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { colorScheme } from '../stores/color-scheme.svelte.js';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  import { stageInsets } from '../stores/stage-insets.svelte.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { map as mapMessages } from '../i18n/groups/map.js';
  import { setMapContext } from './context.js';
  import { type DeckOverlay, type DeckPick, type EngineLoader, loadDeckOverlay, loadEngine } from './loader.js';
  import type { Snippet } from 'svelte';
  import type { MapBounds, MapInstance, MapPadding, MapStyles } from './types.js';
  const t = useMessages(mapMessages);

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** `"maplibre"` (default, no token) or `"mapbox"` (needs `accessToken`). The matching package is a peer you install. */
    engine?: "maplibre" | "mapbox";
    /** Your own import of the engine package, required for `engine="mapbox"`: `engineModule={() => import("mapbox-gl")}`. Written in your app, so your bundler includes the package; the library cannot import an optional peer by name for you. Also pins a specific build of `maplibre-gl`. */
    engineModule?: EngineLoader;
    /** Mapbox access token. Required for `engine="mapbox"`. */
    accessToken?: string;
    /** Basemap style per color scheme. The map switches style when `colorScheme.resolved` changes, without being recreated. */
    styles: MapStyles;
    /** deck.gl layers drawn interleaved in the map. Needs `@deck.gl/core` plus `@deck.gl/maplibre` (`engine="maplibre"`) or `@deck.gl/mapbox` (`engine="mapbox"`). Replace the array to update. An entry may be a promise (the layers of `@codeatlasdev/ui/map/layers`): the stage waits for it and drops it when it resolves to `null`. */
    layers?: unknown[];
    /** Bounds to fit, with `padding`. Changing it fits again. */
    fit?: MapBounds;
    /** Pixels covered by UI on each side (a sidebar, a bottom sheet), kept clear when fitting. Each side defaults to the active `PageFrame`'s `stageInsets`, or 0 without one. */
    padding?: Partial<MapPadding>;
    center?: [number, number];
    zoom?: number;
    /** Accessible name of the map region. */
    label?: string;
    class?: string;
    /** Called once with the engine's map object after the first style loads. */
    onmapready?: (map: MapInstance) => void;
    /** Extra constructor options passed to the engine's `Map` (for example `maxZoom`, `projection`). */
    mapOptions?: Record<string, unknown>;
    /** Overlay content: `<MapControls />`, legends, attribution. */
    children?: Snippet;
  }

  let {
    engine = 'maplibre',
    engineModule,
    accessToken,
    styles,
    layers,
    fit,
    padding,
    center,
    zoom,
    label,
    class: className = '',
    onmapready,
    mapOptions,
    children,
    ...rest
  }: Props = $props();

  let container = $state<HTMLDivElement | null>(null);
  let map = $state.raw<MapInstance | null>(null);
  let overlay: DeckOverlay | null = null;
  let appliedScheme: 'light' | 'dark' | null = null;
  /** `layers` with the promises settled. */
  let resolved = $state.raw<unknown[] | undefined>();
  /** Layers other components add (the draft of `MapDraw`), by key. */
  let extra = $state.raw<Record<string, unknown[]>>({});
  const hoverListeners = new Set<(info: DeckPick) => void>();

  // The area the active PageFrame covers, overridden side by side by an explicit `padding`.
  const pad = $derived<MapPadding>({ ...stageInsets.current, ...padding });
  const styleFor = (scheme: 'light' | 'dark') => styles[scheme];

  // flyTo is an animation: under reduced motion the same camera change lands instantly.
  function move(options: Record<string, unknown>) {
    if (!map) return;
    if (reducedMotion.value || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      const { duration: _d, essential: _e, ...rest } = options;
      map.jumpTo(rest);
    } else {
      map.flyTo(options);
    }
  }

  setMapContext({
    get map() {
      return map;
    },
    get overlay() {
      return overlay;
    },
    move,
    // Called from the caller's effects: reading `extra` here must not make them depend on it.
    setLayers(key, list) {
      const current = untrack(() => extra);
      if (!list.length && !current[key]) return;
      extra = { ...current, [key]: list };
    },
    onHover(fn) {
      hoverListeners.add(fn);
      return () => void hoverListeners.delete(fn);
    },
  });

  onMount(() => {
    let disposed = false;
    let ro: ResizeObserver | undefined;

    (async () => {
      const gl = await loadEngine(engine, engineModule);
      if (disposed || !container) return;
      if (engine === 'mapbox') gl.accessToken = accessToken;
      const scheme = colorScheme.resolved;
      appliedScheme = scheme;
      const instance = new gl.Map({
        ...mapOptions,
        container,
        style: styleFor(scheme),
        ...(center && { center }),
        ...(zoom !== undefined && { zoom }),
        attributionControl: { compact: true },
        ...(engine === 'mapbox' && { accessToken }),
      });
      // The stage fills its box; keep the canvas in step with it (sidebars, window, keyboard).
      ro = new ResizeObserver(() => instance.resize());
      ro.observe(container);
      instance.once('load', () => {
        if (disposed) return;
        map = instance;
        onmapready?.(instance);
      });
    })().catch((e) => console.error(e));

    return () => {
      disposed = true;
      ro?.disconnect();
      overlay?.finalize();
      overlay = null;
      map?.remove();
      map = null;
    };
  });

  // Theme: swap the basemap in place. The deck overlay and camera survive `setStyle`.
  $effect(() => {
    const scheme = colorScheme.resolved;
    if (!map || scheme === appliedScheme) return;
    appliedScheme = scheme;
    map.setStyle(styleFor(scheme) as never);
  });

  // Layers that are promises (`@codeatlasdev/ui/map/layers`) settle first; a `null` is a layer whose peer is missing.
  $effect(() => {
    const current = layers;
    if (!current?.some((l) => l instanceof Promise)) {
      resolved = current;
      return;
    }
    let cancelled = false;
    Promise.all(current).then((list) => {
      if (!cancelled) resolved = list.filter(Boolean);
    });
    return () => {
      cancelled = true;
    };
  });

  // deck.gl layers (and the ones other components add), interleaved with the basemap.
  $effect(() => {
    const all = [...(resolved ?? []), ...Object.values(extra).flat()];
    const m = map;
    if (!m) return;
    if (overlay) {
      overlay.setProps({ layers: all });
      return;
    }
    if (!all.length) return;
    let cancelled = false;
    loadDeckOverlay({ layers: all, onHover: (info) => hoverListeners.forEach((fn) => fn(info)) }, engine)
      .then((o) => {
        if (cancelled) return o.finalize();
        overlay = o;
        m.addControl(o as never);
      })
      .catch((e) => console.error(e));
    return () => {
      cancelled = true;
    };
  });

  // Fit once the map exists and whenever the bounds or the covered area change.
  $effect(() => {
    const m = map;
    const bounds = fit;
    const p = { ...pad };
    if (!m || !bounds) return;
    // The map keeps its padding, and `fitBounds` already fits inside it: passing it again would
    // subtract it twice and leave a wide frame no area (maplibre throws on the empty box).
    m.setPadding(p);
    m.fitBounds(bounds, { animate: !reducedMotion.value });
  });
</script>

<div class="ca-map {className}" role="region" aria-label={label ?? t().map.region} {...rest}>
  <!-- The engine gets its own box inside the canvas box: its stylesheet is unlayered and sets
       `position: relative` on the element it draws into, which would beat the stage's layered rule. -->
  <div class="ca-map__canvas">
    <div class="ca-map__engine" bind:this={container}></div>
  </div>
  {#if children}
    <div class="ca-map__overlay">{@render children()}</div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-map {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: var(--ca-space-16);
      overflow: hidden;
      background: var(--ca-surface-base);
    }

    .ca-map__canvas {
      position: absolute;
      inset: 0;
    }

    .ca-map__engine {
      width: 100%;
      height: 100%;
    }

    /* Controls sit above the canvas but let pan/zoom gestures through everywhere else. */
    .ca-map__overlay {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
    }
    .ca-map__overlay :global(> *) {
      pointer-events: auto;
    }
}
</style>
