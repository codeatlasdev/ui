<script lang="ts" module>
  export interface FlowIssue {
    nodeId: string;
    message: string;
  }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { AlertTriangle, ListTree, Map as MapIcon, Redo2, Undo2, Wand2, X } from '@lucide/svelte';
  import { tick, untrack, type Snippet } from 'svelte';
  import { announce } from '../../utils/announce.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { flowEditor } from '../../i18n/groups/flowEditor.js';
  import IconButton from '../../components/Button/IconButton.svelte';
  import Sheet from '../../components/Sheet/Sheet.svelte';
  import ToggleGroup from '../../components/ToggleGroup/ToggleGroup.svelte';
  import Background from '../Background.svelte';
  import Canvas, { type NodeInfo } from '../Canvas.svelte';
  import Controls from '../Controls.svelte';
  import Minimap from '../Minimap.svelte';
  import CanvasPanel from '../CanvasPanel.svelte';
  import { addEdge, addNode, removeIds, uniqueId } from '../core/doc.js';
  import { History } from '../core/history.js';
  import { layeredLayout } from '../core/layout.js';
  import type { CanvasDoc, CanvasNode, Rect } from '../core/types.js';
  import { type Blocks, type Endpoint, type IsValidConnection, checkConnection, portsOf } from './blocks.js';
  import FlowList from './FlowList.svelte';
  import Palette from './Palette.svelte';
  import { flowStart, placeFree } from './start.js';
  import { mediaBelow } from '../../components/Layout/breakpoints.js';
  import './flow.css';

  type Positions = Record<string, { x: number; y: number }>;

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'class'> {
    /** The flow: `{ nodes, edges }` in the canvas document shape (JSON Canvas compatible). Bindable. */
    flow?: CanvasDoc;
    /** The selected block, or null. Bindable; it opens the side panel. */
    selected?: string | null;
    /** The block types (`defineBlocks`). */
    blocks: Blocks;
    /** The auto-layout: `layered` (built in), or a function that returns a position per block id (dagre, elk). `false`: no button. */
    layout?: 'layered' | false | ((flow: CanvasDoc, sizes: Record<string, { width: number; height: number }>) => Promise<Positions> | Positions);
    /** The problems of the flow; each is drawn as a badge on its block and listed. */
    validate?: (flow: CanvasDoc) => FlowIssue[];
    /** Ids lit as the path of a test run. */
    highlight?: string[];
    /** Refuses a connection the types allow. */
    isValidConnection?: IsValidConnection;
    /** `auto` (default): the list under 900px, the map above. The user's choice sticks. Bindable. */
    view?: 'auto' | 'map' | 'list';
    readonly?: boolean;
    /** Accessible name of the editor. */
    label?: string;
    onchange?: (flow: CanvasDoc) => void;
    /** Extra controls in the top corner. */
    toolbar?: Snippet;
    /** The editor of the selected block: a column beside the map, a `Sheet` below 900px. */
    panel?: Snippet<[CanvasNode]>;
    /** The inside of a block card. Default: icon, title and summary. */
    card?: Snippet<[CanvasNode, NodeInfo]>;
    class?: string;
  }

  let {
    flow = $bindable({ nodes: [], edges: [] }),
    selected = $bindable(null),
    blocks,
    layout = false,
    validate,
    highlight = [],
    isValidConnection,
    view = $bindable('auto'),
    readonly = false,
    label,
    onchange,
    toolbar,
    panel,
    card,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(flowEditor);
  // The buttons read `canUndo`: a counter the history bumps makes them follow it, however the change was made (a key, a button).
  let rev = $state(0);
  const history = new History<CanvasDoc>(200, () => rev++);
  const canUndo = $derived(rev >= 0 && history.canUndo);
  const canRedo = $derived(rev >= 0 && history.canRedo);
  let canvasRef = $state<ReturnType<typeof Canvas>>();
  let mobile = $state(false);
  let picked = $state<string[]>([]);
  let issueAt = 0;

  $effect(() => {
    const mq = window.matchMedia(mediaBelow('md'));
    const sync = () => (mobile = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });

  const shown = $derived(view === 'auto' ? (mobile ? 'list' : 'map') : view);
  // A map on a small screen only reads: pan, pinch and look (editing a graph with a finger is the list's job).
  const mapReadonly = $derived(readonly || mobile);
  const nodeIds = $derived(new Set(flow.nodes.map((n) => n.id)));
  const byId = $derived(new Map(flow.nodes.map((n) => [n.id, n])));

  // `selected` is one block; the canvas selects many. Keep them in step without a loop.
  $effect(() => {
    const first = picked.find((id) => nodeIds.has(id)) ?? null;
    if (first !== untrack(() => selected)) selected = first;
  });
  $effect(() => {
    const s = selected;
    untrack(() => {
      const first = picked.find((id) => nodeIds.has(id)) ?? null;
      if (s !== first) picked = s ? [s] : [];
    });
  });

  const issues = $derived(validate?.(flow) ?? []);
  const errors = $derived(Object.fromEntries(issues.map((i) => [i.nodeId, i.message])) as Record<string, string>);
  const selectedNode = $derived(selected ? byId.get(selected) : undefined);

  function blockLabel(n: CanvasNode): string {
    const title = n.data?.title;
    return typeof title === 'string' && title ? title : (blocks[n.type ?? '']?.label ?? n.id);
  }
  const ports = (n: CanvasNode) => portsOf(blocks, n);
  const canConnect = (from: Endpoint, to: Endpoint) => checkConnection(blocks, flow, from, to, isValidConnection);

  function commit(next: CanvasDoc, key?: string) {
    if (readonly || next === flow) return;
    history.record(flow, key);
    flow = next;
    onchange?.(next);
  }

  function undo() {
    const prev = history.undo(flow);
    if (prev === undefined) return announce(t().flowEditor.undo);
    flow = prev;
    onchange?.(prev);
  }
  function redo() {
    const next = history.redo(flow);
    if (next === undefined) return;
    flow = next;
    onchange?.(next);
  }

  /** Adds a block of `type`: at `at`, else the centre of what is visible (the way for keyboard and touch). */
  async function add(type: string, at?: { x: number; y: number }) {
    const spec = blocks[type];
    if (!spec || readonly) return;
    const size = { width: spec.width ?? 240, height: spec.height ?? 80 };
    const api = shown === 'map' ? canvasRef?.api() : undefined;
    const c = at ?? api?.viewCenter() ?? { x: size.width / 2, y: size.height / 2 };
    const where = placeFree({ x: Math.round(c.x - size.width / 2), y: Math.round(c.y - size.height / 2) }, size, flow.nodes);
    const id = uniqueId(`${type}-`, nodeIds);
    const node: CanvasNode = { id, type, ...where, ...size, data: {} };
    commit(addNode(flow, node));
    announce(t().flowEditor.added(spec.label));
    selected = id;
    if (api) {
      await tick();
      void api.focusNode(id, false);
    }
  }

  function connect(from: Endpoint, to: Endpoint) {
    if (canConnect(from, to)) return;
    const id = uniqueId('edge-', flow.edges.map((e) => e.id));
    commit(addEdge(flow, { id, fromNode: from.node, fromPort: from.port, toNode: to.node, toPort: to.port }));
  }

  function remove(id: string) {
    commit(removeIds(flow, [id]));
    if (selected === id) selected = null;
  }

  async function autoLayout() {
    if (!layout || readonly) return;
    const sizes = Object.fromEntries(flow.nodes.map((n) => [n.id, { width: n.width, height: n.height }]));
    const pos: Positions =
      layout === 'layered'
        ? Object.fromEntries(
            layeredLayout(
              flow.nodes,
              flow.edges.map((e) => ({ from: e.fromNode, to: e.toNode }))
            )
          )
        : await layout(flow, sizes);
    commit({ ...flow, nodes: flow.nodes.map((n) => (pos[n.id] ? { ...n, x: pos[n.id].x, y: pos[n.id].y } : n)) });
    await tick();
    canvasRef?.api().fit();
  }

  function goToIssue() {
    if (!issues.length) return;
    const i = issueAt++ % issues.length;
    const issue = issues[i];
    const n = byId.get(issue.nodeId);
    if (!n) return;
    selected = n.id;
    announce(t().flowEditor.goToIssue(blockLabel(n), issue.message, i + 1, issues.length));
    void canvasRef?.api().focusNode(n.id, false);
  }

  const start = $derived.by<{ rect: Rect; minZoom: number } | 'all'>(() => {
    const rect = untrack(() => flowStart(flow));
    return rect ? { rect, minZoom: 0.7 } : 'all';
  });

  function dragover(e: DragEvent) {
    if (!readonly && !mapReadonly && e.dataTransfer?.types.includes('application/x-ca-block')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }
  function drop(e: DragEvent) {
    const type = e.dataTransfer?.getData('application/x-ca-block');
    const api = canvasRef?.api();
    if (!type || !api || mapReadonly) return;
    e.preventDefault();
    const spec = blocks[type];
    const w = api.clientToWorld(e.clientX, e.clientY);
    void add(type, spec ? w : undefined);
  }

  const views = $derived([
    { value: 'list', label: t().flowEditor.list, icon: ListTree },
    { value: 'map', label: t().flowEditor.map, icon: MapIcon },
  ]);
</script>

{#snippet bar()}
  <div class="ca-flow__bar" role="toolbar" aria-label={label ?? t().flowEditor.label}>
    {#if !readonly}
      <IconButton variant="ghost" size="sm" aria-label={t().flowEditor.undo} disabled={!canUndo} onclick={undo}><Undo2 size={16} /></IconButton>
      <IconButton variant="ghost" size="sm" aria-label={t().flowEditor.redo} disabled={!canRedo} onclick={redo}><Redo2 size={16} /></IconButton>
    {/if}
    {#if layout && !readonly && !mobile}
      <IconButton variant="ghost" size="sm" aria-label={t().flowEditor.fitFlowStart} onclick={autoLayout}><Wand2 size={16} /></IconButton>
    {/if}
    {#if validate}
      <button type="button" class="ca-flow__issues" data-count={issues.length} disabled={issues.length === 0} onclick={goToIssue}>
        <AlertTriangle size={14} />{issues.length ? t().flowEditor.issues(issues.length) : t().flowEditor.noIssues}
      </button>
    {/if}
    <ToggleGroup items={views} size="sm" required value={shown} aria-label={t().flowEditor.viewSwitch} onchange={(v: string | string[]) => v && (view = v as 'map' | 'list')} />
    {@render toolbar?.()}
  </div>
{/snippet}

{#snippet defaultCard(n: CanvasNode, info: NodeInfo)}
  {@const spec = blocks[n.type ?? '']}
  {@const Icon = spec?.icon}
  <div class="ca-flow__card" data-type={n.type}>
    {#if Icon}<span class="ca-flow__card-icon"><Icon size={18} /></span>{/if}
    <span class="ca-flow__card-text">
      <span class="ca-flow__card-title">{blockLabel(n)}</span>
      {#if typeof n.data?.summary === 'string' && n.data.summary}<span class="ca-flow__card-summary">{n.data.summary}</span>{/if}
    </span>
    {#if info.error}<span class="ca-flow__badge" aria-hidden="true"><AlertTriangle size={14} /></span>{/if}
  </div>
{/snippet}

<div {...rest} class="ca-flow {className}" data-view={shown} data-mobile={mobile ? '' : undefined}>
  {#if shown === 'map' && !mapReadonly}
    <Palette items={Object.entries(blocks).map(([id, b]) => ({ id, ...b }))} onadd={(type) => add(type)} />
  {/if}
  <div class="ca-flow__main">
    {#if shown === 'map'}
      <!-- The palette's drag has no keyboard form: clicking a block adds it (documented). -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="ca-flow__stage" ondragover={dragover} ondrop={drop}>
        <Canvas
          bind:this={canvasRef}
          bind:doc={flow}
          bind:selected={picked}
          {history}
          label={label ?? t().flowEditor.label}
          readonly={mapReadonly}
          {ports}
          {canConnect}
          nodeLabel={blockLabel}
          {highlight}
          {errors}
          grid={8}
          panOnDrag
          initialView={start}
          onconnect={connect}
          onchange={(d) => onchange?.(d)}
        >
          {#snippet node(n, info)}
            {#if card}{@render card(n, info)}{:else}{@render defaultCard(n, info)}{/if}
          {/snippet}
          <Background />
          <CanvasPanel position="top-end">{@render bar()}</CanvasPanel>
          <!-- The read-only map of a small screen keeps zoom and fit and drops the minimap, which would cover blocks. -->
          <CanvasPanel position="bottom-end">{#if !mobile}<Minimap />{/if}<Controls minimapToggle={!mobile} /></CanvasPanel>
        </Canvas>
      </div>
    {:else}
      <div class="ca-flow__list-wrap">
        {@render bar()}
        <FlowList {flow} {blocks} bind:selected {errors} {isValidConnection} readonly={readonly} nodeLabel={blockLabel} onadd={(type) => add(type)} onremove={remove} onconnect={connect} ondisconnect={(id) => commit(removeIds(flow, [id]))} onundo={undo} onredo={redo} />
      </div>
    {/if}
    {#if mapReadonly && shown === 'map' && !readonly}
      <p class="ca-flow__note">{t().flowEditor.mapReadOnly}</p>
    {/if}
  </div>
  {#if panel && selectedNode}
    {#if mobile}
      <Sheet open title={blockLabel(selectedNode)} onclose={() => (selected = null)}>
        {@render panel(selectedNode)}
      </Sheet>
    {:else}
      <aside class="ca-flow__panel" aria-label={t().flowEditor.panel}>
        <div class="ca-flow__panel-head">
          <h2 class="ca-flow__panel-title">{blockLabel(selectedNode)}</h2>
          <IconButton variant="ghost" size="sm" aria-label={t().flowEditor.closePanel} onclick={() => (selected = null)}><X size={16} /></IconButton>
        </div>
        <div class="ca-flow__panel-body">{@render panel(selectedNode)}</div>
      </aside>
    {/if}
  {/if}
</div>
