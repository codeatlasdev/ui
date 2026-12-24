<script lang="ts" module>
  export type Tool = 'select' | 'hand' | 'sticky' | 'rect' | 'ellipse' | 'text' | 'pen';
</script>

<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { Circle, Download, Hand, Image as ImageIcon, Maximize2, Minimize2, MousePointer2, Pencil, Redo2, Square, StickyNote, Type, Undo2 } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { whiteboard as messages } from '../../i18n/groups/whiteboard.js';
  import { rovingFocus } from '../../primitives/index.js';
  import IconButton from '../../components/Button/IconButton.svelte';
  import { announce } from '../../utils/announce.js';
  import { Background, Canvas, CanvasPanel, Controls, addNode, uniqueId, updateNode, type CanvasChange } from '../index.js';
  import type { Camera, CanvasDoc, CanvasNode } from '../core/types.js';
  import { isTypingTarget } from '../../primitives/typing.js';
  import { BOARD_TYPES, boardOps, opsToSvg, penNode, simplifyStroke, STICKY_SIZE } from './shapes.js';
  import { pageThemeState } from '../theme.svelte.js';
  import ShapeLayer from './ShapeLayer.svelte';
  import './board.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'class'> {
    /** The board: `{ nodes, edges }`, items are nodes of type `sticky`, `rect`, `ellipse`, `text` and `pen`. Bindable. */
    doc?: CanvasDoc;
    /** Ids of the selected items. Bindable. */
    selected?: string[];
    camera?: Camera;
    /** Accessible name of the board. */
    label?: string;
    /** Items cannot be added, moved or edited; the board still pans and zooms. */
    readonly?: boolean;
    /** Snap to this grid while dragging (world units). Default 8. */
    grid?: number;
    /** The board changed: the new document, the one before, and what changed it (see `Canvas` `onchange`). */
    onchange?: (doc: CanvasDoc, previous: CanvasDoc, change: CanvasChange) => void;
    class?: string;
  }

  let {
    doc = $bindable({ nodes: [], edges: [] }),
    selected = $bindable([]),
    camera = $bindable({ x: 0, y: 0, z: 1 }),
    label,
    readonly = false,
    grid = 8,
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(messages);
  let canvasRef = $state<ReturnType<typeof Canvas>>();
  let tool = $state<Tool>('select');
  let editing = $state<string>();
  let ink = $state.raw<{ x: number; y: number }[]>([]);
  let toolbar = $state<HTMLElement>();

  $effect(() => (toolbar ? rovingFocus(toolbar, { selector: 'button', orientation: 'horizontal', loop: false }) : undefined));
  const theme = pageThemeState();
  const palette = $derived(theme.current);

  const SIZES: Record<Exclude<Tool, 'select' | 'hand' | 'pen'>, { width: number; height: number }> = {
    sticky: { width: STICKY_SIZE, height: STICKY_SIZE },
    rect: { width: 200, height: 120 },
    ellipse: { width: 200, height: 120 },
    text: { width: 240, height: 32 },
  };

  const layered = (n: CanvasNode) => BOARD_TYPES.has(n.type ?? '');
  const kindName = (type: string | undefined) => (type && Object.hasOwn(t().whiteboard, type) ? (t().whiteboard as Record<string, unknown>)[type] as string : type ?? '');
  const textOf = (n: CanvasNode) => (typeof n.data?.text === 'string' ? n.data.text : '');
  const nodeLabel = (n: CanvasNode) => t().whiteboard.item(kindName(n.type), textOf(n).slice(0, 80));
  const api = () => canvasRef?.api();

  const creating = (tl: Tool): tl is keyof typeof SIZES => tl in SIZES;

  async function create(type: keyof typeof SIZES, at?: { x: number; y: number }) {
    const a = api();
    if (!a || readonly) return;
    const size = SIZES[type];
    const c = at ?? a.viewCenter();
    const id = uniqueId(`${type}-`, doc.nodes.map((n) => n.id));
    const node: CanvasNode = { id, type, x: Math.round(c.x - size.width / 2), y: Math.round(c.y - size.height / 2), ...size, data: { text: '' } };
    a.commit(addNode(doc, node));
    a.select([id]);
    announce(t().whiteboard.added(kindName(type)));
    await tick();
    await a.focusNode(id, false);
    // A sticky and a text start in edit mode: that is why they were added. After the focus move, which would blur the field.
    if (type === 'sticky' || type === 'text') editing = id;
  }

  function pick(next: Tool, e: MouseEvent) {
    tool = next;
    // A click with no pointer (keyboard, assistive technology) has nowhere to place: put it at the centre of the view.
    if (creating(next) && e.detail === 0) {
      void create(next);
      tool = 'select';
    }
  }

  // ── pointer tools: placing, drawing and moving the board, before the canvas sees the press ────
  function down(e: PointerEvent) {
    const a = api();
    const target = e.target as Element;
    if (!a || tool === 'select' || target.closest('[data-nodrag]') || !target.closest('[data-ca-canvas]')) return;
    if (readonly && tool !== 'hand') return;
    if (ink.length || (e.pointerType === 'touch' && !e.isPrimary)) {
      ink = [];
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    if (creating(tool)) {
      void create(tool, a.clientToWorld(e.clientX, e.clientY));
      tool = 'select';
      return;
    }
    const id = e.pointerId;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      if (tool === 'hand') {
        a.panBy(m.movementX, m.movementY);
      } else ink = [...ink, a.clientToWorld(m.clientX, m.clientY)];
    };
    const up = (u: PointerEvent) => {
      if (u.pointerId !== id) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (tool === 'pen' && ink.length) {
        const pts = simplifyStroke(ink);
        ink = [];
        a.commit(addNode(doc, penNode(uniqueId('pen-', doc.nodes.map((n) => n.id)), pts, { width: 3 })));
      }
    };
    if (tool === 'pen') ink = [a.clientToWorld(e.clientX, e.clientY)];
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  // Tool keys, when focus is on the board and not in a field.
  function keydown(e: KeyboardEvent) {
    if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const map: Record<string, Tool> = { v: 'select', h: 'hand', s: 'sticky', r: 'rect', e: 'ellipse', t: 'text', p: 'pen' };
    const next = map[e.key.toLowerCase()];
    if (!next) return;
    e.preventDefault();
    if (creating(next)) void create(next);
    else tool = next;
  }

  // ── editing ───────────────────────────────────────────────────────────────────
  function commitText(n: CanvasNode, value: string) {
    editing = undefined;
    if (value !== textOf(n)) api()?.commit(updateNode(doc, n.id, { data: { ...n.data, text: value } }), `text:${n.id}`);
    void api()?.focusNode(n.id, false);
  }
  const focusOnMount = (el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  };

  // ── the selection: color and size ────────────────────────────────────────────
  const picked = $derived(doc.nodes.filter((n) => selected.includes(n.id) && layered(n)));
  function setColor(color: string | undefined) {
    const a = api();
    if (!a || picked.length === 0) return;
    let next = doc;
    for (const n of picked) next = updateNode(next, n.id, { color });
    a.commit(next, `color:${picked.map((n) => n.id).join(',')}`);
  }
  function scale(factor: number) {
    const a = api();
    if (!a || picked.length === 0) return;
    let next = doc;
    const snap = (v: number) => Math.max(grid * 4, Math.round((v * factor) / grid) * grid);
    for (const n of picked) if (n.type !== 'pen') next = updateNode(next, n.id, { width: snap(n.width), height: snap(n.height) });
    a.commit(next);
  }
  function resizeDown(e: PointerEvent, n: CanvasNode) {
    const a = api();
    if (!a || readonly) return;
    e.stopPropagation();
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const start = a.clientToWorld(e.clientX, e.clientY);
    const from = doc;
    const key = a.nextDragKey();
    const move = (m: PointerEvent) => {
      const w = a.clientToWorld(m.clientX, m.clientY);
      const snap = (v: number) => (grid ? Math.round(v / grid) * grid : v);
      a.commit(updateNode(from, n.id, { width: Math.max(grid * 4 || 32, snap(n.width + w.x - start.x)), height: Math.max(grid * 4 || 32, snap(n.height + w.y - start.y)) }), key);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  // ── export ────────────────────────────────────────────────────────────────────
  async function download(kind: 'svg' | 'png') {
    const { exportSVG, exportPNG } = await import('../export.js');
    const theme = palette;
    const options = { theme, title: label ?? t().whiteboard.label, renderNode: (n: CanvasNode) => (layered(n) ? opsToSvg(boardOps(n, theme)) : undefined) };
    const blob = kind === 'svg' ? new Blob([exportSVG(doc, options)], { type: 'image/svg+xml' }) : await exportPNG(doc, options);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `board.${kind}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tools = $derived([
    { id: 'select', label: t().whiteboard.select, icon: MousePointer2, key: 'V' },
    { id: 'hand', label: t().whiteboard.hand, icon: Hand, key: 'H' },
    { id: 'sticky', label: t().whiteboard.sticky, icon: StickyNote, key: 'S' },
    { id: 'rect', label: t().whiteboard.rect, icon: Square, key: 'R' },
    { id: 'ellipse', label: t().whiteboard.ellipse, icon: Circle, key: 'E' },
    { id: 'text', label: t().whiteboard.text, icon: Type, key: 'T' },
    { id: 'pen', label: t().whiteboard.pen, icon: Pencil, key: 'P' },
  ] as const);
  const swatch = (i: number) => palette.presets[i];
</script>

<!-- The tool keys and the pointer tools sit around the canvas, which keeps its own keyboard model. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div {...rest} class="ca-board {className}" data-tool={tool} onpointerdowncapture={chain(rest.onpointerdowncapture, down)} onkeydown={chain(rest.onkeydown, keydown)}>
  <Canvas
    bind:this={canvasRef}
    bind:doc
    bind:selected
    bind:camera
    label={label ?? t().whiteboard.label}
    {readonly}
    {grid}
    {layered}
    {nodeLabel}
    ports={() => []}
    panOnDrag={tool === 'select' && !readonly}
    selectionOnDrag={false}
    initialView={false}
    onopen={(n) => !readonly && (n.type === 'sticky' || n.type === 'text' || n.type === 'rect' || n.type === 'ellipse') && (editing = n.id)}
    {onchange}
  >
    {#snippet node(n)}
      {@const ops = boardOps(n, palette)}
      <svg class="ca-board__item" viewBox="{n.x} {n.y} {n.width} {n.height}" aria-hidden="true">{@html opsToSvg(ops)}</svg>
      {#if editing === n.id}
        <textarea
          class="ca-board__edit"
          data-nodrag
          aria-label={t().whiteboard.editText}
          value={textOf(n)}
          {@attach focusOnMount}
          onblur={(e) => editing === n.id && commitText(n, e.currentTarget.value)}
          onkeydown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              editing = undefined;
              void api()?.focusNode(n.id, false);
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              commitText(n, e.currentTarget.value);
            }
          }}
        ></textarea>
      {/if}
      {#if !readonly && selected.length === 1 && selected[0] === n.id && n.type !== 'pen'}
        <span class="ca-board__resize" data-nodrag role="presentation" onpointerdown={(e) => resizeDown(e, n)}></span>
      {/if}
    {/snippet}
    <Background variant="dots" />
    <ShapeLayer />
    {#if ink.length}
      <svg class="ca-board__ink" aria-hidden="true">
        <path d="M{ink.map((p) => `${p.x * camera.z + camera.x},${p.y * camera.z + camera.y}`).join(' L')}" />
      </svg>
    {/if}
    <CanvasPanel position="top-center">
      <div bind:this={toolbar} class="ca-board__bar" role="toolbar" aria-label={t().whiteboard.tools}>
        {#each tools as tl (tl.id)}
          {#if !readonly || tl.id === 'select' || tl.id === 'hand'}
            <IconButton variant={tool === tl.id ? 'filled' : 'ghost'} size="sm" aria-label={tl.label} aria-pressed={tool === tl.id} aria-keyshortcuts={tl.key} title="{tl.label} ({tl.key})" onclick={(e: MouseEvent) => pick(tl.id, e)}><tl.icon size={16} /></IconButton>
          {/if}
        {/each}
        {#if !readonly}
          <span class="ca-board__sep" role="separator" aria-orientation="vertical"></span>
          <IconButton variant="ghost" size="sm" aria-label={t().whiteboard.undo} onclick={() => api()?.undo()}><Undo2 size={16} /></IconButton>
          <IconButton variant="ghost" size="sm" aria-label={t().whiteboard.redo} onclick={() => api()?.redo()}><Redo2 size={16} /></IconButton>
        {/if}
        <span class="ca-board__sep" role="separator" aria-orientation="vertical"></span>
        <IconButton variant="ghost" size="sm" aria-label={t().whiteboard.exportSvg} onclick={() => download('svg')}><Download size={16} /></IconButton>
        <IconButton variant="ghost" size="sm" aria-label={t().whiteboard.exportPng} onclick={() => download('png')}><ImageIcon size={16} /></IconButton>
      </div>
      {#if !readonly && picked.length}
        <div class="ca-board__bar ca-board__bar--selection" role="toolbar" aria-label={t().whiteboard.color}>
          <button type="button" class="ca-board__swatch" data-none aria-label={t().whiteboard.colorNone} onclick={() => setColor(undefined)}></button>
          {#each t().whiteboard.colors as name, i (name)}
            <button type="button" class="ca-board__swatch" style="--ca-swatch:{swatch(i)}" aria-label={name} aria-pressed={picked.every((n) => n.color === String(i + 1))} onclick={() => setColor(String(i + 1))}></button>
          {/each}
          <IconButton variant="ghost" size="sm" aria-label={t().whiteboard.smaller} onclick={() => scale(0.8)}><Minimize2 size={16} /></IconButton>
          <IconButton variant="ghost" size="sm" aria-label={t().whiteboard.larger} onclick={() => scale(1.25)}><Maximize2 size={16} /></IconButton>
        </div>
      {/if}
    </CanvasPanel>
    <CanvasPanel position="bottom-end"><Controls minimapToggle={false} /></CanvasPanel>
  </Canvas>
</div>
