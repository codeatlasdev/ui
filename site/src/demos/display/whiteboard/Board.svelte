<script lang="ts">
  import type { CanvasDoc } from '@codeatlasdev/ui/canvas';
  import { Whiteboard } from '@codeatlasdev/ui/canvas/board';

  let doc = $state.raw<CanvasDoc>({
    nodes: [
      { id: 'sticky-1', type: 'sticky', x: 16, y: 112, width: 132, height: 112, color: '3', data: { text: 'Ideas for the launch' } },
      { id: 'rect-1', type: 'rect', x: 164, y: 112, width: 120, height: 56, data: { text: 'Plan' } },
      { id: 'ellipse-1', type: 'ellipse', x: 164, y: 180, width: 120, height: 52, color: '4', data: { text: 'Done' } },
    ],
    edges: [],
  });
</script>

<div class="wb-demo">
  <Whiteboard bind:doc label="Launch board" />
</div>

<style>
  .wb-demo { width: 100%; height: 26rem; }
</style>
