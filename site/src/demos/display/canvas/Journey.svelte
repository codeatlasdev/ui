<script lang="ts">
  import { addEdge, Background, Canvas, CanvasPanel, Controls, Minimap, type CanvasDoc } from '@codeatlasdev/ui/canvas';

  let doc = $state.raw<CanvasDoc>({
    nodes: [
      { id: 'start', x: 0, y: 40, width: 200, height: 64, data: { title: 'Start' } },
      { id: 'reply', x: 320, y: 0, width: 200, height: 64, data: { title: 'Send reply' } },
      { id: 'wait', x: 320, y: 120, width: 200, height: 64, data: { title: 'Wait a day' } },
    ],
    edges: [{ id: 'e1', fromNode: 'start', fromPort: 'out', toNode: 'reply', toPort: 'in' }],
  });
  let selected = $state<string[]>([]);
</script>

<div class="cv-demo">
  <Canvas
    bind:doc
    bind:selected
    label="Journey"
    grid={8}
    onconnect={(from, to) =>
      (doc = addEdge(doc, { id: `e-${doc.edges.length + 1}`, fromNode: from.node, fromPort: from.port, toNode: to.node, toPort: to.port }))}
  >
    {#snippet node(n)}<strong class="cv-demo__title">{n.data?.title}</strong>{/snippet}
    <Background variant="dots" />
    <CanvasPanel position="bottom-end"><Minimap /><Controls /></CanvasPanel>
  </Canvas>
</div>

<style>
  .cv-demo { width: 100%; height: 22rem; }
  .cv-demo__title { display: block; padding: var(--ca-space-3); }
</style>
