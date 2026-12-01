<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { colorScheme } from '../../stores/color-scheme.svelte.js';
  import { onTokensChange } from '../../tokens/rgba.js';
  import { announce } from '../../utils/announce.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { mapDraw } from '../../i18n/groups/mapDraw.js';
  import { tokenColor } from '../color.js';
  import { getMapContext } from '../context.js';
  import type { MapEdit, MapVertex } from '../types.js';
  import { onMapClick } from './click.js';
  import { canFinish, type DraftPoint, draftShape } from './draft.js';
  import { hitTest, insertAfter, midpoints, moveTo, removeAt } from './edit.js';
  import { draftLayers } from './draft-layers.js';
  const t = useMessages(mapDraw);
  const uid = $props.id();

  /** Other attributes go to the root `<p>`. */
  interface Props extends Omit<HTMLAttributes<HTMLParagraphElement>, 'class' | 'id'> {
    class?: string;
    /** `'draw'` (default): clicks add vertices. `'edit'`: the vertices of `draft` are dragged, inserted at a midpoint (drag it) and removed (double click); with the keyboard PageDown/PageUp select, arrows move, Enter inserts, Delete removes. */
    mode?: 'draw' | 'edit';
    /** A vertex of `draft` was moved, inserted or removed (`mode="edit"`). */
    onedit?: (edit: MapEdit) => void;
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
    class: className = '',
    mode = 'draw',
    onedit,
    active = true,
    minVertices,
    draft = $bindable([]),
    onvertexadd,
    ondrawcancel,
    ondrawfinish,
    ...rest
  }: Props = $props();

  const ctx = getMapContext();
  const hintId = `${uid}-hint`;
  const LAYERS = `draw-${uid}`;
  let cursor = $state.raw<DraftPoint | null>(null);
  let tokenTick = $state(0);
  const editing = $derived(mode === 'edit');
  /** Pixels around a handle that count as on it; a touch needs more room. */
  const HIT = 12;
  let selected = $state<number | null>(null);
  let original: DraftPoint[] = [];
  const copy = (list: readonly DraftPoint[]) => list.map((p) => [...p] as DraftPoint);

  // Escape in edit mode puts the polygon back as it was when editing began.
  $effect(() => {
    if (editing) original = untrack(() => copy(draft));
    selected = null;
  });

  function edited(type: MapEdit['type'], index: number, at: DraftPoint) {
    onedit?.({ type, index, lng: at[0], lat: at[1] });
  }

  function removeVertex(i: number) {
    const gone = draft[i];
    const next = removeAt(draft, i, minVertices);
    if (!gone || !next) {
      announce(t().mapDraw.minimum(Math.max(3, minVertices ?? 3)));
      return;
    }
    draft = next;
    selected = selected === null ? null : Math.min(selected, next.length - 1);
    edited('remove', i, gone);
    announce(t().mapDraw.vertexRemoved(next.length));
  }

  function nudge(dx: number, dy: number) {
    const m = ctx.map;
    const at = selected === null ? undefined : draft[selected];
    if (!m || selected === null || !at) return;
    const p = m.project(at);
    const q = m.unproject([p.x + dx, p.y + dy]);
    draft = moveTo(draft, selected, [q.lng, q.lat]);
    edited('move', selected, [q.lng, q.lat]);
    announce(t().mapDraw.moved(selected + 1));
  }

  // Pointer and touch: grab a vertex, or a midpoint (it becomes a vertex once it moves), and drag it.
  $effect(() => {
    const m = ctx.map;
    if (!active || !editing || !m) return;
    type Grab = { kind: 'vertex' | 'mid'; index: number; x: number; y: number; moved: boolean; inserted: boolean };
    let grab: Grab | null = null;
    const screen = () => draft.map((p) => m.project(p));
    type At = { point: { x: number; y: number }; lngLat: { lng: number; lat: number }; preventDefault(): void };
    const start = (e: At) => {
      const h = hitTest(screen(), e.point.x, e.point.y, HIT);
      if (!h) return;
      // Stops the map from panning with the handle.
      e.preventDefault();
      grab = { ...h, x: e.point.x, y: e.point.y, moved: false, inserted: false };
      if (h.kind === 'vertex') selected = h.index;
    };
    const move = (e: At) => {
      if (!grab) {
        const over = hitTest(screen(), e.point.x, e.point.y, HIT);
        m.getCanvas().style.cursor = over ? 'move' : '';
        return;
      }
      // A tap is not a drag: stay put until the pointer has really moved.
      if (!grab.moved && Math.hypot(e.point.x - grab.x, e.point.y - grab.y) < 3) return;
      grab.moved = true;
      if (grab.kind === 'mid') {
        const r = insertAfter(draft, grab.index);
        draft = r.draft;
        grab = { ...grab, kind: 'vertex', index: r.index, inserted: true };
        selected = r.index;
      }
      draft = moveTo(draft, grab.index, [e.lngLat.lng, e.lngLat.lat]);
    };
    const end = () => {
      const g = grab;
      grab = null;
      const at = g && draft[g.index];
      if (!g?.moved || !at) return;
      edited(g.inserted ? 'insert' : 'move', g.index, at);
      announce(g.inserted ? t().mapDraw.inserted(g.index + 1) : t().mapDraw.moved(g.index + 1));
    };
    const remove = (e: At) => {
      const h = hitTest(screen(), e.point.x, e.point.y, HIT);
      if (h?.kind === 'vertex') removeVertex(h.index);
    };
    m.on('mousedown', start as never);
    m.on('touchstart', start as never);
    m.on('mousemove', move as never);
    m.on('touchmove', move as never);
    m.on('dblclick', remove as never);
    m.on('touchend', end);
    m.on('touchcancel', end);
    window.addEventListener('mouseup', end);
    return () => {
      m.off('mousedown', start as never);
      m.off('touchstart', start as never);
      m.off('mousemove', move as never);
      m.off('touchmove', move as never);
      m.off('dblclick', remove as never);
      m.off('touchend', end);
      m.off('touchcancel', end);
      window.removeEventListener('mouseup', end);
      m.getCanvas().style.cursor = '';
    };
  });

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
    if (!active || editing || !ctx.map) return;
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
    if (!active || editing || !m) return;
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
    if (!editing) canvas.style.cursor = 'crosshair';
    canvas.setAttribute('aria-describedby', hintId);
    return () => {
      if (zoomWasOn) m.doubleClickZoom.enable();
      if (!editing) canvas.style.cursor = '';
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
      const stop = () => {
        k.preventDefault();
        // The map's keyboard handling (arrows pan) sits below the stage: the key must not reach it.
        k.stopPropagation();
      };
      if (editing) {
        const n = draft.length;
        const arrow: Record<string, [number, number]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        };
        if (k.key === 'Escape') {
          stop();
          draft = copy(original);
          selected = null;
          ondrawcancel?.();
          announce(t().mapDraw.cancelled);
        } else if ((k.key === 'PageDown' || k.key === 'PageUp') && n) {
          stop();
          const step = k.key === 'PageDown' ? 1 : -1;
          selected = selected === null ? (step === 1 ? 0 : n - 1) : (selected + step + n) % n;
          announce(t().mapDraw.selected(selected + 1, n));
        } else if (k.key in arrow && selected !== null) {
          stop();
          const [dx, dy] = arrow[k.key] as [number, number];
          const px = k.shiftKey ? 1 : 10;
          nudge(dx * px, dy * px);
        } else if (k.key === 'Enter') {
          stop();
          if (k.shiftKey) finish();
          else if (selected !== null) {
            const r = insertAfter(draft, selected);
            draft = r.draft;
            selected = r.index;
            edited('insert', r.index, r.draft[r.index] as DraftPoint);
            announce(t().mapDraw.inserted(r.index + 1));
          }
        } else if ((k.key === 'Delete' || k.key === 'Backspace') && selected !== null) {
          stop();
          removeVertex(selected);
        }
        return;
      }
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
    stage.addEventListener('keydown', onKey, true);
    return () => stage.removeEventListener('keydown', onKey, true);
  });

  // The preview: a line, then a polygon, a handle per vertex, colored by `--ca-map-draft-*`.
  $effect(() => onTokensChange(() => tokenTick++));
  $effect(() => {
    void tokenTick;
    void colorScheme.resolved;
    const m = ctx.map;
    const editable = active && editing;
    const pick = selected;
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
    draftLayers(
      draftShape(points, active && !editing ? cursor : null),
      colors,
      editable ? { mids: midpoints(points), selected: pick === null ? null : (points[pick] ?? null) } : undefined
    ).then((list) => {
      if (!cancelled) ctx.setLayers(LAYERS, list);
    });
    return () => {
      cancelled = true;
    };
  });
  $effect(() => () => ctx.setLayers(LAYERS, []));
</script>

{#if active}
  <p {...rest} class="ca-sr-only {className}" id={hintId}>{editing ? t().mapDraw.editHint : t().mapDraw.hint}</p>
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
