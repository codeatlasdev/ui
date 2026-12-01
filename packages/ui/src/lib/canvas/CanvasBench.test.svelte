<script lang="ts">
  import { onMount } from 'svelte';
  import Background from './Background.svelte';
  import Canvas from './Canvas.svelte';
  import type { Camera, CanvasDoc } from './core/types.js';
  import type { CanvasState } from './state.svelte.js';

  let { doc: initial, onready }: { doc: CanvasDoc; onready: (api: CanvasState) => void } = $props();
  // svelte-ignore state_referenced_locally
  let doc = $state.raw(initial);
  let camera = $state<Camera>({ x: 0, y: 0, z: 0.6 });
  let canvas = $state<ReturnType<typeof Canvas>>();
  onMount(() => onready((canvas as ReturnType<typeof Canvas>).api()));
</script>

<div style="width: 1280px; height: 720px">
  <Canvas bind:this={canvas} bind:doc bind:camera label="Bench" initialView={false}>
    {#snippet node(n)}<strong style="display:block;padding:12px">{n.data?.title}</strong>{/snippet}
    <Background />
  </Canvas>
</div>
