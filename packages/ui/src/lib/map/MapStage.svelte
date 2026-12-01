<script lang="ts">
  import { onMount } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { colorScheme } from '../stores/color-scheme.svelte.js';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  import { stageInsets } from '../stores/stage-insets.svelte.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { map as mapMessages } from '../i18n/groups/map.js';
  import { announce } from '../utils/announce.js';
  import { onTokensChange } from '../tokens/rgba.js';
  import { setMapContext } from './context.js';
  import { tokenColor } from './color.js';
  import { canFinish, type DraftPoint, draftShape } from './draft.js';
  import { draftLayers as buildDraftLayers } from './draft-layers.js';
  import { type DeckOverlay, type DeckPick, type EngineLoader, loadDeckOverlay, loadEngine } from './loader.js';
  import type { Snippet } from 'svelte';
  import type {
    DrawMode,
    MapBounds,
    MapInstance,
    MapPadding,
    MapPickInfo,
    MapPoint,
    MapStyles,
    MapVertex,
  } from './types.js';
  const t = useMessages(mapMessages);
  const uid = $props.id();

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
    /** Content shown next to the pointer while it is over an object of a `pickable` layer. */
    tooltip?: Snippet<[MapPickInfo]>;
    /** The pointer moved over a `pickable` layer (the picked object) or left it (`null`). */
    onlayerhover?: (info: MapPickInfo | null) => void;
    /** A click on an object of a `pickable` layer. A click on it is not a map click and adds no vertex. */
    onlayerclick?: (info: MapPickInfo) => void;
    /** A click on the map, not on a pickable object: the longitude and latitude under the pointer. Also while drawing. */
    onmapclick?: (point: MapPoint) => void;
    /** Turns clicks into the vertices of a polygon: crosshair, no double-click zoom, Escape cancels, Backspace removes the last vertex, Enter adds one at the center, Shift+Enter finishes. */
    drawMode?: DrawMode | null;
    /** The vertices drawn so far as `[lng, lat]`. Bind it to read, edit or clear them; the stage draws it as a preview with a handle per vertex. */
    draft?: DraftPoint[];
    /** A vertex was added by a click or by Enter. */
    onvertexadd?: (vertex: MapVertex) => void;
    /** Escape was pressed while drawing; `draft` is cleared. */
    ondrawcancel?: () => void;
    /** The polygon was finished (Shift+Enter, or a click on the first vertex) with at least `minVertices` vertices. `draft` is kept. */
    ondrawfinish?: (vertices: DraftPoint[]) => void;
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
    tooltip,
    onlayerhover,
    onlayerclick,
    onmapclick,
    drawMode,
    draft = $bindable([]),
    onvertexadd,
    ondrawcancel,
    ondrawfinish,
    fit,
    padding,
    center,
    zoom,
    label,
    class: className = '',
    onmapready,
    mapOptions,
    children,
    onkeydown: userKeydown,
    ...rest
  }: Props = $props();

  let root = $state<HTMLDivElement | null>(null);
  let container = $state<HTMLDivElement | null>(null);
  let map = $state.raw<MapInstance | null>(null);
  let overlay: DeckOverlay | null = null;
  let hover = $state.raw<MapPickInfo | null>(null);
  /** `layers` with the promises settled. */
  let resolved = $state.raw<unknown[] | undefined>();
  let draftPreview = $state.raw<unknown[]>([]);
  let cursor = $state.raw<DraftPoint | null>(null);
  let tokenTick = $state(0);
  let appliedScheme: 'light' | 'dark' | null = null;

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
    move,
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

  const toPick = (info: DeckPick): MapPickInfo | null =>
    info.object
      ? {
          x: info.x,
          y: info.y,
          object: info.object,
          index: info.index,
          layerId: info.layer?.id ?? null,
          coordinate: info.coordinate as [number, number] | undefined,
        }
      : null;

  function onHover(info: DeckPick) {
    const picked = toPick(info);
    if (!picked && !hover) return;
    hover = picked;
    onlayerhover?.(picked);
  }

  // deck.gl layers (and the draft preview), interleaved with the basemap.
  $effect(() => {
    const all = [...(resolved ?? []), ...draftPreview];
    const m = map;
    if (!m) return;
    if (overlay) {
      overlay.setProps({ layers: all });
      return;
    }
    if (!all.length) return;
    let cancelled = false;
    loadDeckOverlay({ layers: all, onHover }, engine)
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

  // ─── Drawing ───────────────────────────────────────────────────────────────
  const drawing = $derived(!!drawMode);
  const hintId = `${uid}-draw-hint`;

  function addVertex(lng: number, lat: number) {
    const index = draft.length;
    draft = [...draft, [lng, lat]];
    onvertexadd?.({ lng, lat, index });
    announce(t().map.vertexAdded(draft.length));
  }

  function finish() {
    if (!canFinish(draft, drawMode?.minVertices)) return;
    ondrawfinish?.(draft.map((p) => [...p] as DraftPoint));
    announce(t().map.drawFinished(draft.length));
  }

  function cancel() {
    draft = [];
    ondrawcancel?.();
    announce(t().map.drawCancelled);
  }

  // Clicks: a click on an object of a pickable layer belongs to the layer; any other is a map click.
  $effect(() => {
    const m = map;
    if (!m) return;
    let frame = 0;
    let pending: DraftPoint | null = null;
    const onMapClick = (e: { lngLat: { lng: number; lat: number }; point: { x: number; y: number } }) => {
      // Picked here, not through deck.gl's own click, so a tap and a keyboard-driven click behave alike.
      const hit = overlay?.pickObject({ x: e.point.x, y: e.point.y, radius: 3 });
      const picked = hit && toPick(hit);
      if (picked) return onlayerclick?.(picked);
      const { lng, lat } = e.lngLat;
      onmapclick?.({ lng, lat });
      if (!drawMode) return;
      const first = draft[0];
      if (first && canFinish(draft, drawMode.minVertices)) {
        const p = m.project(first as [number, number]);
        if (Math.hypot(p.x - e.point.x, p.y - e.point.y) <= 10) return finish();
      }
      addVertex(lng, lat);
    };
    // The preview follows the pointer, at most once per frame.
    const onMove = (e: { lngLat: { lng: number; lat: number } }) => {
      if (!drawMode) return;
      pending = [e.lngLat.lng, e.lngLat.lat];
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        cursor = pending;
      });
    };
    const onOut = () => {
      pending = null;
      cursor = null;
    };
    m.on('click', onMapClick as never);
    m.on('mousemove', onMove as never);
    m.on('mouseout', onOut);
    return () => {
      cancelAnimationFrame(frame);
      m.off('click', onMapClick as never);
      m.off('mousemove', onMove as never);
      m.off('mouseout', onOut);
    };
  });

  // While drawing: crosshair, no double-click zoom (a double click is two vertices, not a zoom), keys described.
  $effect(() => {
    const m = map;
    if (!m || !drawing) return;
    const zoomWasOn = m.doubleClickZoom.isEnabled();
    const canvas = m.getCanvas();
    m.doubleClickZoom.disable();
    canvas.style.cursor = 'crosshair';
    canvas.setAttribute('aria-describedby', hintId);
    return () => {
      if (zoomWasOn) m.doubleClickZoom.enable();
      canvas.style.cursor = '';
      canvas.removeAttribute('aria-describedby');
      cursor = null;
    };
  });

  // The preview: a line, then a polygon, a handle per vertex, colored by `--ca-map-draft-*`.
  onMount(() => onTokensChange(() => tokenTick++));
  $effect(() => {
    void tokenTick;
    void colorScheme.resolved;
    const points = draft.map((p) => [...p] as DraftPoint);
    const follow = drawing ? cursor : null;
    if (!root || (!drawing && !points.length)) {
      draftPreview = [];
      return;
    }
    const style = getComputedStyle(root);
    const color = (name: string): [number, number, number, number] => {
      const [r, g, b, a] = tokenColor(style.getPropertyValue(name).trim());
      return [r, g, b, Math.round(a * 255)];
    };
    const colors = {
      stroke: color('--ca-map-draft-stroke'),
      fill: color('--ca-map-draft-fill'),
      handle: color('--ca-map-draft-handle'),
    };
    let cancelled = false;
    buildDraftLayers(draftShape(points, follow), colors).then((list) => {
      if (!cancelled) draftPreview = list;
    });
    return () => {
      cancelled = true;
    };
  });

  function keydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
    (userKeydown as ((e: KeyboardEvent) => void) | undefined)?.(e);
    // Keys on the controls (an Enter on a button) are theirs.
    if (!drawMode || e.defaultPrevented || (e.target as Element).closest('.ca-map__overlay')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    } else if (e.key === 'Backspace' && draft.length) {
      e.preventDefault();
      draft = draft.slice(0, -1);
      announce(t().map.vertexRemoved(draft.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) finish();
      else if (map) {
        const c = map.getCenter();
        addVertex(c.lng, c.lat);
      }
    }
  }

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

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="ca-map {className}"
  role="region"
  aria-label={label ?? t().map.region}
  {...rest}
  bind:this={root}
  onkeydown={keydown}
>
  <!-- The engine gets its own box inside the canvas box: its stylesheet is unlayered and sets
       `position: relative` on the element it draws into, which would beat the stage's layered rule. -->
  <div class="ca-map__canvas">
    <div class="ca-map__engine" bind:this={container}></div>
  </div>
  {#if drawing}
    <p class="ca-sr-only" id={hintId}>{t().map.drawHint}</p>
  {/if}
  {#if tooltip && hover}
    <div
      class="ca-map__tooltip"
      role="tooltip"
      style:--ca-map-tip-x="{hover.x}px"
      style:--ca-map-tip-y="{hover.y}px"
      data-flip-x={hover.x > (root?.clientWidth ?? 0) / 2 ? '' : undefined}
      data-flip-y={hover.y > (root?.clientHeight ?? 0) / 2 ? '' : undefined}
    >
      {@render tooltip(hover)}
    </div>
  {/if}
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
      /* The preview of a shape being drawn (\`drawMode\`); override them on the stage. */
      --ca-map-draft-stroke: var(--ca-brand-main);
      --ca-map-draft-fill: color-mix(in oklab, var(--ca-brand-main) 22%, transparent);
      --ca-map-draft-handle: var(--ca-surface-base);
    }

    .ca-map__canvas {
      position: absolute;
      inset: 0;
    }

    .ca-map__engine {
      width: 100%;
      height: 100%;
    }

    /* Beside the pointer, never under it: the pointer must keep reaching the layer. */
    .ca-map__tooltip {
      position: absolute;
      left: var(--ca-map-tip-x);
      top: var(--ca-map-tip-y);
      transform: translate(var(--ca-space-3), var(--ca-space-3));
      z-index: 2;
      pointer-events: none;
      max-width: 240px;
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-tooltip-bg);
      color: var(--ca-tooltip-fg);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-body);
      box-shadow: var(--ca-shadow-md);
    }
    .ca-map__tooltip[data-flip-x] {
      transform: translate(calc(-100% - var(--ca-space-3)), var(--ca-space-3));
    }
    .ca-map__tooltip[data-flip-y] {
      transform: translate(var(--ca-space-3), calc(-100% - var(--ca-space-3)));
    }
    .ca-map__tooltip[data-flip-x][data-flip-y] {
      transform: translate(calc(-100% - var(--ca-space-3)), calc(-100% - var(--ca-space-3)));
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
