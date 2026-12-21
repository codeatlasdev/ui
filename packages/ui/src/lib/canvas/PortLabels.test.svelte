<script lang="ts">
  /** Harness: one block with a success and an error output, labels shown or not. */
  import Canvas from './Canvas.svelte';
  import type { PortDef } from './core/ports.js';
  import type { CanvasDoc } from './core/types.js';

  let { portLabels }: { portLabels?: boolean } = $props();
  const doc: CanvasDoc = { nodes: [{ id: 'a', type: 'text', text: 'Check', x: 0, y: 0, width: 200, height: 80 }], edges: [] };
  const ports = (): PortDef[] => [
    { id: 'in', side: 'left', kind: 'target' },
    { id: 'yes', side: 'right', kind: 'source', label: 'Approved', tone: 'success' },
    { id: 'no', side: 'right', kind: 'source', label: 'Rejected', tone: 'error' },
  ];
</script>

<Canvas {doc} {ports} {portLabels} label="Flow">
  {#snippet node(n)}<span>{n.text}</span>{/snippet}
</Canvas>
