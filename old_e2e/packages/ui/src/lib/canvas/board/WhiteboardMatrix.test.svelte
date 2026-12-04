<script lang="ts">
  import type { Camera, CanvasDoc } from '../core/types.js';
  import Whiteboard from './Whiteboard.svelte';

  let doc = $state.raw<CanvasDoc>({
    nodes: [
      { id: 's1', type: 'sticky', x: 20, y: 20, width: 160, height: 160, data: { text: 'Plain yellow note with some words to wrap' } },
      { id: 's2', type: 'sticky', x: 200, y: 20, width: 160, height: 160, color: '5', data: { text: 'Cyan note' } },
      { id: 's3', type: 'sticky', x: 380, y: 20, width: 160, height: 160, color: '6', data: { text: 'Purple note' } },
      { id: 'r1', type: 'rect', x: 20, y: 210, width: 200, height: 100, data: { text: 'Rectangle' } },
      { id: 'r2', type: 'rect', x: 240, y: 210, width: 200, height: 100, color: '4', data: { text: 'Green' } },
      { id: 'o1', type: 'ellipse', x: 460, y: 210, width: 200, height: 100, color: '1', data: { text: 'Red ellipse' } },
      { id: 't1', type: 'text', x: 560, y: 40, width: 200, height: 32, data: { text: 'A text label' } },
      { id: 'p1', type: 'pen', x: 560, y: 100, width: 120, height: 60, data: { points: [4, 50, 30, 10, 60, 50, 90, 10, 116, 50], width: 3 } },
    ],
    edges: [],
  });
  let selected = $state<string[]>(['s2']);
  let camera = $state<Camera>({ x: 0, y: 0, z: 1 });
</script>

<div data-testid="matrix" style="width: 780px; height: 400px">
  <Whiteboard bind:doc bind:selected bind:camera label="Matrix board" />
</div>
