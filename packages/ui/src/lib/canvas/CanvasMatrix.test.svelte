<script lang="ts">
  import Background from './Background.svelte';
  import Canvas from './Canvas.svelte';
  import CanvasPanel from './CanvasPanel.svelte';
  import Controls from './Controls.svelte';
  import Minimap from './Minimap.svelte';
  import type { PortDef } from './core/ports.js';
  import type { Camera, CanvasDoc } from './core/types.js';

  // Every state of the canvas in one frame: plain, selected, focused, error, highlighted, a coloured node, edges
  // (selected, highlighted, labelled), handles with labels, panels. `data-testid="matrix"` is what the screenshot takes.
  const doc: CanvasDoc = {
    nodes: [
      { id: 'a', x: 20, y: 20, width: 180, height: 64, data: { title: 'Plain' } },
      { id: 'b', x: 280, y: 20, width: 180, height: 64, data: { title: 'Selected' } },
      { id: 'c', x: 540, y: 20, width: 180, height: 64, data: { title: 'Error' } },
      { id: 'd', x: 20, y: 160, width: 180, height: 64, data: { title: 'Highlighted' } },
      { id: 'e', x: 280, y: 160, width: 180, height: 64, color: '4', data: { title: 'Coloured' } },
      { id: 'f', x: 540, y: 160, width: 180, height: 64, color: '1', data: { title: 'Preset red' } },
    ],
    edges: [
      { id: 'e1', fromNode: 'a', fromPort: 'out', toNode: 'b', toPort: 'in', label: 'yes' },
      { id: 'e2', fromNode: 'b', fromPort: 'out', toNode: 'c', toPort: 'in' },
      { id: 'e3', fromNode: 'd', fromPort: 'out', toNode: 'e', toPort: 'in' },
      { id: 'e4', fromNode: 'e', fromPort: 'out', toNode: 'f', toPort: 'in' },
    ],
  };
  let selected = $state<string[]>(['b', 'e2']);
  let camera = $state<Camera>({ x: 0, y: 0, z: 1 });
  const ports = (): PortDef[] => [
    { id: 'in', side: 'left', kind: 'target' },
    { id: 'out', side: 'right', kind: 'source', label: 'out' },
  ];
</script>

<div data-testid="matrix" style="width: 760px; height: 320px">
  <Canvas {doc} bind:selected bind:camera label="Matrix" {ports} initialView={false} highlight={['d', 'e']} errors={{ c: 'Missing a reply' }}>
    {#snippet node(n)}<strong style="display:block;padding:12px">{n.data?.title}</strong>{/snippet}
    <Background variant="dots" />
    <CanvasPanel position="bottom-end"><Minimap /><Controls /></CanvasPanel>
  </Canvas>
</div>
