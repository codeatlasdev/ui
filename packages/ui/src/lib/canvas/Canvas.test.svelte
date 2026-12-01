<script lang="ts">
  import Background from './Background.svelte';
  import Canvas from './Canvas.svelte';
  import Controls from './Controls.svelte';
  import Minimap from './Minimap.svelte';
  import type { Endpoint, PortDef } from './core/ports.js';
  import type { Camera, CanvasDoc } from './core/types.js';

  let {
    doc: initial,
    readonly = false,
    stage,
    connects = [],
    opened = [],
    renders = {},
    menus = [],
    initialView = false,
    camera: startCamera = { x: 0, y: 0, z: 1 },
  }: {
    doc: CanvasDoc;
    readonly?: boolean;
    stage?: { x: number; y: number; width: number; height: number };
    connects?: { from: Endpoint; to: Endpoint }[];
    opened?: string[];
    renders?: Record<string, number>;
    menus?: { x: number; y: number; node?: string }[];
    initialView?: 'all' | false;
    camera?: Camera;
  } = $props();

  // svelte-ignore state_referenced_locally
  let doc = $state.raw(initial);
  let selected = $state<string[]>([]);
  // svelte-ignore state_referenced_locally
  let camera = $state<Camera>(startCamera);

  const ports = (): PortDef[] => [
    { id: 'in', side: 'left', kind: 'target' },
    { id: 'out', side: 'right', kind: 'source' },
  ];
</script>

<div style="width: 800px; height: 500px">
  <Canvas
    bind:doc
    bind:selected
    bind:camera
    label="Test canvas"
    {readonly}
    {stage}
    {ports}
    {initialView}
    grid={8}
    nodeLabel={(n) => String(n.data?.title ?? n.id)}
    onconnect={(from, to) => connects.push({ from, to })}
    onopen={(n) => opened.push(n.id)}
    oncontextmenu={(at) => menus.push({ x: at.x, y: at.y, node: at.node?.id })}
  >
    {#snippet node(n)}{(renders[n.id] = (renders[n.id] ?? 0) + 1, '')}<span class="title">{n.data?.title ?? n.id}</span>{/snippet}
    <Background />
    <Controls />
    <Minimap />
  </Canvas>
</div>
<output data-testid="state">{selected.join(',')}|{doc.nodes.map((n) => `${n.id}@${n.x},${n.y}`).join(' ')}|{doc.edges.length}|{camera.x},{camera.y},{camera.z.toFixed(3)}</output>
