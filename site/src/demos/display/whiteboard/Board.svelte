<script lang="ts">
  import type { CanvasDoc } from '@codeatlasdev/ui/canvas';
  import { Whiteboard } from '@codeatlasdev/ui/canvas/board';

  let doc = $state.raw<CanvasDoc>({
    nodes: [
      { id: 'sticky-1', type: 'sticky', x: 40, y: 40, width: 160, height: 160, color: '3', data: { text: 'Ideas for the launch' } },
      { id: 'rect-1', type: 'rect', x: 280, y: 60, width: 200, height: 120, data: { text: 'Plan' } },
      { id: 'ellipse-1', type: 'ellipse', x: 280, y: 220, width: 200, height: 100, color: '4', data: { text: 'Done' } },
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
