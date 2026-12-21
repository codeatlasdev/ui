<script lang="ts">
  /** Harness: a board whose onchange reads the change the canvas reports (#2066). */
  import Whiteboard from './Whiteboard.svelte';
  import type { CanvasChange } from '../canvas-options.js';
  import type { CanvasDoc } from '../core/types.js';

  let doc = $state<CanvasDoc>({ nodes: [{ id: 'n', type: 'text', text: 'Note', x: 0, y: 0, width: 160, height: 80 }], edges: [] });
  let kinds = $state<string[]>([]);
  const onchange = (_d: CanvasDoc, _p: CanvasDoc, change: CanvasChange) => (kinds = [...kinds, change.kind]);
</script>

<Whiteboard bind:doc {onchange} />
<output data-testid="kinds">{kinds.join(' ')}</output>
