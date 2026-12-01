<script lang="ts">
  import { colorScheme } from '../../stores/color-scheme.svelte.js';
  import { onTokensChange } from '../../tokens/rgba.js';
  import { announce } from '../../utils/announce.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { mapDraw } from '../../i18n/groups/mapDraw.js';
  import { tokenColor } from '../color.js';
  import { getMapContext } from '../context.js';
  import type { MapVertex } from '../types.js';
  import { onMapClick } from './click.js';
  import { canFinish, type DraftPoint, draftShape } from './draft.js';
  import { draftLayers } from './draft-layers.js';
  const t = useMessages(mapDraw);
  const uid = $props.id();

  interface Props {
    /** Whether clicks add vertices. Default `true`; mount the component only while the user draws, or switch this off to keep showing `draft`. */
    active?: boolean;
    /** Vertices needed before the polygon can be finished. Default and floor: 3. */
    minVertices?: number;
    /** The vertices drawn so far as `[lng, lat]`. Bind it to read, edit or clear them; it is drawn as a preview with a handle per vertex. */
    draft?: DraftPoint[];
    /** A vertex was added by a click or by Enter. */
    onvertexadd?: (vertex: MapVertex) => void;
    /** Escape was pressed while drawing; `draft` is cleared. */
    ondrawcancel?: () => void;
    /** The polygon was finished (Shift+Enter, or a click on the first vertex) with at least `minVertices` vertices. `draft` is kept. */
    ondrawfinish?: (vertices: DraftPoint[]) => void;
  }

  let {
    active = true,
    minVertices,
    draft = $bindable([]),
    onvertexadd,
    ondrawcancel,
    ondrawfinish,
  }: Props = $props();

  const ctx = getMapContext();
  const hintId = `${uid}-hint`;
  const LAYERS = `draw-${uid}`;
  let cursor = $state.raw<DraftPoint | null>(null);
  let tokenTick = $state(0);

  function addVertex(lng: number, lat: number) {
    const index = draft.length;
    draft = [...draft, [lng, lat]];
    onvertexadd?.({ lng, lat, index });
    announce(t().mapDraw.vertexAdded(draft.length));
  }

  function finish() {
    if (!canFinish(draft, minVertices)) return;
    ondrawfinish?.(draft.map((p) => [...p] as DraftPoint));
    announce(t().mapDraw.finished(draft.length));
  }

  // A click on a pickable object belongs to its layer; any other adds a vertex, or finishes on the first one.
  $effect(() => {
    if (!active || !ctx.map) return;
    const m = ctx.map;
    return onMapClick(ctx, ({ lng, lat, x, y }, picked) => {
      if (picked) return;
      const first = draft[0];
      if (first && canFinish(draft, minVertices)) {
        const p = m.project(first);
        if (Math.hypot(p.x - x, p.y - y) <= 10) return finish();
      }
      addVertex(lng, lat);
    });
  });

  // The preview follows the pointer, at most once per frame.
  $effect(() => {
    const m = ctx.map;
    if (!active || !m) return;
    let frame = 0;
    let pending: DraftPoint | null = null;
    const onMove = (e: { lngLat: { lng: number; lat: number } }) => {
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
    m.on('mousemove', onMove as never);
    m.on('mouseout', onOut);
    return () => {
      cancelAnimationFrame(frame);
      m.off('mousemove', onMove as never);
      m.off('mouseout', onOut);
      cursor = null;
    };
  });

  // While drawing: crosshair, no double-click zoom (a double click is two vertices, not a zoom), keys described.
  $effect(() => {
    const m = ctx.map;
    if (!active || !m) return;
    const zoomWasOn = m.doubleClickZoom.isEnabled();
    const canvas = m.getCanvas();
    m.doubleClickZoom.disable();
    canvas.style.cursor = 'crosshair';
    canvas.setAttribute('aria-describedby', hintId);
    return () => {
      if (zoomWasOn) m.doubleClickZoom.enable();
      canvas.style.cursor = '';
      canvas.removeAttribute('aria-describedby');
    };
  });

  // Keys on the stage, except on its controls (an Enter on a button is the button's).
  $effect(() => {
    const m = ctx.map;
    if (!active || !m) return;
    const stage = m.getContainer().closest('.ca-map') ?? m.getContainer();
    const onKey = (e: Event) => {
      const k = e as KeyboardEvent;
      if (k.defaultPrevented || (k.target as Element).closest('.ca-map__overlay')) return;
      if (k.key === 'Escape') {
        k.preventDefault();
        draft = [];
        ondrawcancel?.();
        announce(t().mapDraw.cancelled);
      } else if (k.key === 'Backspace' && draft.length) {
        k.preventDefault();
        draft = draft.slice(0, -1);
        announce(t().mapDraw.vertexRemoved(draft.length));
      } else if (k.key === 'Enter') {
        k.preventDefault();
        if (k.shiftKey) finish();
        else {
          const c = m.getCenter();
          addVertex(c.lng, c.lat);
        }
      }
    };
    stage.addEventListener('keydown', onKey);
    return () => stage.removeEventListener('keydown', onKey);
  });

  // The preview: a line, then a polygon, a handle per vertex, colored by `--ca-map-draft-*`.
  $effect(() => onTokensChange(() => tokenTick++));
  $effect(() => {
    void tokenTick;
    void colorScheme.resolved;
    const m = ctx.map;
    const points = draft.map((p) => [...p] as DraftPoint);
    if (!m || (!active && !points.length)) {
      ctx.setLayers(LAYERS, []);
      return;
    }
    const style = getComputedStyle(m.getContainer());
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
    draftLayers(draftShape(points, active ? cursor : null), colors).then((list) => {
      if (!cancelled) ctx.setLayers(LAYERS, list);
    });
    return () => {
      cancelled = true;
    };
  });
  $effect(() => () => ctx.setLayers(LAYERS, []));
</script>

{#if active}
  <p class="ca-sr-only" id={hintId}>{t().mapDraw.hint}</p>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The preview colors; override them on the stage. */
    :global(.ca-map) {
      --ca-map-draft-stroke: var(--ca-brand-main);
      --ca-map-draft-fill: color-mix(in oklab, var(--ca-brand-main) 22%, transparent);
      --ca-map-draft-handle: var(--ca-surface-base);
    }
}
</style>
