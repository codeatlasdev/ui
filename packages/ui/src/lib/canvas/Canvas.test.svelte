<script lang="ts">
  /** Harness: a small flow (three 120×60 blocks) in a canvas; the camera is written out and the canvas API is on the probe. */
  import Canvas from './Canvas.svelte';
  import type { Camera, CanvasDoc } from './core/types.js';
  import type { CanvasState } from './state.svelte.js';

  let { fitMaxZoom }: { fitMaxZoom?: number } = $props();
  let camera = $state<Camera>({ x: 0, y: 0, z: 1 });
  let canvas = $state<{ api(): CanvasState }>();
  let probe = $state<HTMLElement>();
  $effect(() => {
    if (probe && canvas) Object.assign(probe, { api: canvas.api() });
  });
  const doc: CanvasDoc = {
    nodes: ['a', 'b', 'c'].map((id, i) => ({ id, type: 'text', text: id, x: i * 160, y: 0, width: 120, height: 60 })),
    edges: [],
  };
</script>

<Canvas bind:this={canvas} {doc} {fitMaxZoom} bind:camera label="Flow">
  {#snippet node(n)}<span>{n.id}</span>{/snippet}
</Canvas>
<span data-testid="api" bind:this={probe}></span>
<output data-testid="camera">{camera.x},{camera.z}</output>
