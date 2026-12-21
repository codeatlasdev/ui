<script lang="ts">
  /** Harness: an editor that keeps its own history; the canvas reports each change with its kind. */
  import Canvas from './Canvas.svelte';
  import type { CanvasChange } from './canvas-options.js';
  import type { CanvasDoc } from './core/types.js';

  let { own = true }: { own?: boolean } = $props();
  let log = $state<string[]>([]);
  let undos = $state(0);
  let doc = $state<CanvasDoc>({
    nodes: ['a', 'b'].map((id, i) => ({ id, type: 'text', text: id, x: i * 200, y: 0, width: 120, height: 60 })),
    edges: [],
  });
  const record = (_d: CanvasDoc, _p: CanvasDoc, c: CanvasChange) => (log = [...log, `${c.kind}:${c.key ?? ''}`]);
</script>

<Canvas bind:doc label="Flow" onchange={record} onundo={own ? () => undos++ : undefined} onredo={own ? () => undos-- : undefined}>
  {#snippet node(n)}<span>{n.text}</span>{/snippet}
</Canvas>
<output data-testid="log">{log.join(" ")}</output>
<output data-testid="undos">{undos}</output>
