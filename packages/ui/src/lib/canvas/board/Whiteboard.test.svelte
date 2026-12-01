<script lang="ts">
  import type { Camera, CanvasDoc } from '../core/types.js';
  import Whiteboard from './Whiteboard.svelte';

  let { doc: initial, readonly = false }: { doc: CanvasDoc; readonly?: boolean } = $props();

  // svelte-ignore state_referenced_locally
  let doc = $state.raw(initial);
  let selected = $state<string[]>([]);
  let camera = $state<Camera>({ x: 0, y: 0, z: 1 });
</script>

<div style="width: 800px; height: 500px">
  <Whiteboard bind:doc bind:selected bind:camera {readonly} label="Test board" />
</div>
<output data-testid="state">{selected.join(',')}|{doc.nodes.map((n) => `${n.id}:${n.type}@${n.x},${n.y},${n.width}x${n.height}${n.color ? `#${n.color}` : ''}${typeof n.data?.text === 'string' && n.data.text ? `"${n.data.text}"` : ''}`).join(' ')}|{camera.x},{camera.y},{camera.z.toFixed(3)}</output>
