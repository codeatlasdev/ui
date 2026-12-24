<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { longpress } from '../actions/longpress.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { canvas as canvasMessages } from '../i18n/groups/canvas.js';
  import { History } from './core/history.js';
  import { anchorOf, type PortDef } from './core/ports.js';
  import { orthogonalPath, defaultLeg } from './core/route.js';
  import type { CanvasDoc, CanvasNode } from './core/types.js';
  import type { CanvasOptions, NodeInfo } from './canvas-options.js';
  import { canvasColor } from './core/jsoncanvas.js';
  import { provideCanvas } from './context.js';
  import { bindInput } from './input.js';
  import { handleKey } from './keys.js';
  import { CanvasState } from './state.svelte.js';
  import './canvas.css';

  interface Props extends CanvasOptions {
    /** The content of a node. The canvas draws the box, the handles and the focus. */
    node: Snippet<[CanvasNode, NodeInfo]>;
    /** Panels and the background: `Background`, `CanvasPanel`, `Controls`, `Minimap`. */
    children?: Snippet;
  }

  let {
    doc = $bindable({ nodes: [], edges: [] }),
    selected = $bindable([]),
    camera = $bindable({ x: 0, y: 0, z: 1 }),
    label,
    minZoom = 0.1,
    maxZoom = 4,
    fitMaxZoom = 1,
    grid = 0,
    snapObjects = true,
    readonly = false,
    stage,
    panOnDrag = true,
    selectionOnDrag = false,
    marqueeMode = 'touch',
    wheelMode = 'zoom',
    ports = () => [{ id: 'out', side: 'right', kind: 'source' }, { id: 'in', side: 'left', kind: 'target' }],
    portLabels = true,
    canConnect,
    nodeLabel,
    layered,
    highlight = [],
    errors = {},
    initialView = 'all',
    history = new History<CanvasDoc>(),
    onundo,
    onredo,
    onconnect,
    onopen,
    onchange,
    oncontextmenu,
    class: className = '',
    node,
    children,
    style,
    ...rest
  }: Props = $props();

  const t = useMessages(canvasMessages);
  const uid = $props.id();

  const canvas = new CanvasState({
    doc: () => doc,
    setDoc: (d) => (doc = d),
    camera: () => camera,
    setCamera: (c) => (camera = c),
    selected: () => selected,
    setSelected: (ids) => (selected = ids),
    history: () => history,
    ports: () => ports,
    canConnect: () => canConnect,
    nodeLabel: () => nodeLabel,
    layered: () => layered,
    readonly: () => readonly,
    minZoom: () => minZoom,
    maxZoom: () => maxZoom,
    fitMaxZoom: () => fitMaxZoom,
    snapGrid: () => grid,
    stage: () => stage,
    wheelMode: () => wheelMode,
    t: () => t().canvas,
    onconnect: (f, to) => onconnect?.(f, to),
    onopen: (n) => onopen?.(n),
    onundo: () => onundo,
    onredo: () => onredo,
    onchange: (d, p, c) => onchange?.(d, p, c),
  });
  provideCanvas(canvas);

  /** The canvas state: zoom, fit, commit and focus for a toolbar or a kit built on it. */
  export function api(): CanvasState {
    return canvas;
  }
  let viewport = $state<HTMLElement>();
  const errorOf = (id: string) => (Object.hasOwn(errors, id) ? errors[id] : undefined);
  const highlighted = $derived(new Set(highlight));
  const nodeCount = $derived(doc.nodes.length);

  // The viewport size, and the first view once it is known.
  let placed = false;
  $effect(() => {
    const el = viewport;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width === canvas.size.width && r.height === canvas.size.height) return;
      canvas.size = { width: r.width, height: r.height };
      if (placed || r.width === 0) return;
      placed = true;
      untrack(() => {
        if (initialView === false) return void canvas.setCamera(camera);
        if (initialView === 'all') {
          if (stage) canvas.fit(stage, { padding: 24 });
          else if (doc.nodes.length) canvas.fit();
        } else canvas.fit(initialView.rect, { minZoom: initialView.minZoom });
      });
    };
    measure();
    // Measured a frame later: a size change that re-renders what the observer watches would otherwise loop in the same frame.
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });

  $effect(() => {
    if (!viewport) return;
    const el = viewport;
    canvas.el = el;
    const stop = bindInput(el, canvas, {
      panOnDrag: () => panOnDrag,
      selectionOnDrag: () => selectionOnDrag,
      marqueeMode: () => marqueeMode,
      snapObjects: () => snapObjects,
    });
    const onKey = (e: KeyboardEvent) => {
      if (handleKey(canvas, e)) e.preventDefault();
    };
    const onFocusIn = (e: FocusEvent) => {
      const id = (e.target as Element).closest<HTMLElement>('[data-ca-canvas-node]')?.dataset.caCanvasNode;
      if (id) canvas.focusId = id;
    };
    const onMenu = (e: MouseEvent) => {
      if (!oncontextmenu) return;
      e.preventDefault();
      const id = (e.target as Element).closest<HTMLElement>('[data-ca-canvas-node]')?.dataset.caCanvasNode;
      // The menu key has no pointer: open it at the focused node.
      const n = id ? canvas.nodeById.get(id) : undefined;
      const at = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : atNode(n);
      oncontextmenu({ ...at, node: n });
    };
    el.addEventListener('keydown', onKey);
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('contextmenu', onMenu);
    return () => {
      stop();
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('contextmenu', onMenu);
    };
  });

  function atNode(n: CanvasNode | undefined) {
    const box = n && viewport?.querySelector(`[data-ca-canvas-node="${CSS.escape(n.id)}"]`)?.getBoundingClientRect();
    return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 };
  }

  function longPressed(e: CustomEvent<{ x: number; y: number }>) {
    const id = (document.elementFromPoint(e.detail.x, e.detail.y) as Element | null)?.closest<HTMLElement>('[data-ca-canvas-node]')?.dataset.caCanvasNode;
    oncontextmenu?.({ x: e.detail.x, y: e.detail.y, node: id ? canvas.nodeById.get(id) : undefined });
  }

  function describe(n: CanvasNode): string {
    const names = doc.edges.filter((e) => e.fromNode === n.id).map((e) => canvas.labelOf(e.toNode));
    return names.length ? t().canvas.connectsTo(names.join(', ')) : t().canvas.noConnections;
  }

  const preview = $derived.by(() => {
    const c = canvas.connect;
    if (!c?.preview) return undefined;
    const from = canvas.nodeById.get(c.from.node);
    if (!from) return undefined;
    const a = anchorOf(from, ports(from), c.from.port, 'right');
    return orthogonalPath(a, c.preview, defaultLeg(a, c.preview));
  });

  const targeted = $derived(canvas.connect && !canvas.connect.preview ? canvas.connect.targets[canvas.connect.index] : undefined);

  function portStyle(n: CanvasNode, p: PortDef): string {
    const same = ports(n).filter((q) => q.side === p.side);
    return `--ca-port-t:${((same.findIndex((q) => q.id === p.id) + 1) / (same.length + 1)) * 100}%`;
  }
</script>

<!-- One tab stop for the whole canvas: the roving node, or the canvas itself while it is empty. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div {...rest}
  bind:this={viewport}
  class="ca-canvas {className}"
  role="group"
  aria-roledescription="canvas"
  aria-label={label ?? t().canvas.label}
  aria-describedby="{uid}-help{rest['aria-describedby'] ? ' ' + rest['aria-describedby'] : ''}"
  tabindex={nodeCount === 0 ? 0 : -1}
  data-ca-canvas
  data-readonly={readonly ? '' : undefined}
  data-panning={canvas.panning || canvas.spaceDown ? '' : undefined}
  data-dragging={canvas.dragging ? '' : undefined}
  style="--ca-canvas-x:{camera.x}px;--ca-canvas-y:{camera.y}px;--ca-canvas-z:{camera.z};{style ?? ''}"
  {@attach longpress({ onlongpress: longPressed })}
>
  <p id="{uid}-help" class="ca-sr-only">{t().canvas.instructions}</p>
  {@render children?.()}

  <div class="ca-canvas__world">
    {#if stage}<div class="ca-canvas__stage" style="--ca-stage-x:{stage.x}px;--ca-stage-y:{stage.y}px;--ca-stage-w:{stage.width}px;--ca-stage-h:{stage.height}px"></div>{/if}

    <svg class="ca-canvas__edges" aria-hidden="true">
      <defs>
        <marker id="{uid}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="context-stroke" /></marker>
      </defs>
      {#each canvas.visibleEdges as g (g.id)}
        <g
          class="ca-canvas__edge"
          data-edge-id={g.id}
          data-selected={canvas.selectedSet.has(g.id) ? '' : undefined}
          data-highlight={highlighted.has(g.edge.fromNode) && highlighted.has(g.edge.toNode) ? '' : undefined}
          style={canvasColor(g.edge.color) ? `--ca-edge-color:${canvasColor(g.edge.color)}` : undefined}
        >
          <path class="ca-canvas__edge-hit" d={g.d} />
          <path class="ca-canvas__edge-line" d={g.d} marker-end="url(#{uid}-arrow)" />
          {#if g.label}
            <text class="ca-canvas__edge-label" x={g.label.x} y={g.label.y} text-anchor="middle">{g.edge.label}</text>
          {/if}
        </g>
      {/each}
      {#if preview}<path class="ca-canvas__edge-line" data-preview d={preview} />{/if}
      {#each canvas.guides as g}
        {#if g.axis === 'x'}
          <line class="ca-canvas__guide" x1={g.at} x2={g.at} y1={g.from} y2={g.to} />
        {:else}
          <line class="ca-canvas__guide" y1={g.at} y2={g.at} x1={g.from} x2={g.to} />
        {/if}
      {/each}
    </svg>

    {#each canvas.visibleNodes as n (n.id)}
      {@const isSelected = canvas.selectedSet.has(n.id)}
      <!-- A node is a named group with one roving tab stop (APG composite widget): keys are handled on the canvas. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="ca-canvas__node"
        role="group"
        aria-roledescription={t().canvas.nodeRole}
        aria-label="{canvas.label(n)}{isSelected ? `, ${t().canvas.selectedSuffix}` : ''}{errorOf(n.id) ? `, ${errorOf(n.id)}` : ''}"
        aria-describedby="{uid}-d-{n.id}"
        tabindex={canvas.tabStop === n.id ? 0 : -1}
        data-ca-canvas-node={n.id}
        data-type={n.type}
        data-selected={isSelected ? '' : undefined}
        data-highlight={highlighted.has(n.id) ? '' : undefined}
        data-error={errorOf(n.id) ? '' : undefined}
        data-connect-from={canvas.connect?.from.node === n.id ? '' : undefined}
        data-connect-target={targeted?.node === n.id ? '' : undefined}
        style="--ca-node-x:{n.x}px;--ca-node-y:{n.y}px;--ca-node-w:{n.width}px;--ca-node-h:{n.height}px{canvasColor(n.color) ? `;--ca-node-color:${canvasColor(n.color)}` : ''}"
        ondblclick={() => onopen?.(n)}
      >
        <span id="{uid}-d-{n.id}" class="ca-sr-only">{describe(n)}</span>
        {@render node(n, { selected: isSelected, focused: canvas.focusId === n.id, highlighted: highlighted.has(n.id), error: errorOf(n.id) })}
        {#each ports(n) as p (p.id)}
          <span
            class="ca-canvas__port"
            data-port={p.id}
            data-kind={p.kind}
            data-side={p.side}
            data-tone={p.tone}
            data-target={targeted?.node === n.id && targeted.port === p.id ? '' : undefined}
            style={portStyle(n, p)}
            aria-hidden="true"
          >{#if p.label && portLabels}<span class="ca-canvas__port-label">{p.label}</span>{/if}</span>
        {/each}
      </div>
    {/each}
  </div>

  {#if canvas.marquee}
    <div class="ca-canvas__marquee" style="--ca-m-x:{canvas.marquee.x}px;--ca-m-y:{canvas.marquee.y}px;--ca-m-w:{canvas.marquee.width}px;--ca-m-h:{canvas.marquee.height}px"></div>
  {/if}
</div>
