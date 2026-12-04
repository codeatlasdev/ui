<script lang="ts">
  import { Bot, GitBranch, Zap } from '@lucide/svelte';
  import FlowEditor from './FlowEditor.svelte';
  import { defineBlocks } from './blocks.js';
  import type { CanvasDoc } from '../core/types.js';

  let {
    flow: initial,
    view = 'auto',
    readonly = false,
    layout = false,
    validate,
    changes = [],
  }: {
    flow: CanvasDoc;
    view?: 'auto' | 'map' | 'list';
    readonly?: boolean;
    layout?: 'layered' | false;
    validate?: (f: CanvasDoc) => { nodeId: string; message: string }[];
    changes?: CanvasDoc[];
  } = $props();

  const blocks = defineBlocks({
    trigger: { label: 'Trigger', icon: Zap, description: 'Starts the flow', ports: { out: { kind: 'source', type: 'flow' } } },
    message: { label: 'Message', icon: Bot, ports: { in: { kind: 'target', accepts: ['flow'] }, out: { kind: 'source', type: 'flow' } } },
    decision: {
      label: 'Decision',
      icon: GitBranch,
      ports: { in: { kind: 'target', accepts: ['flow'] }, yes: { kind: 'source', type: 'flow', label: 'Yes' }, no: { kind: 'source', type: 'flow', label: 'No' } },
    },
  });

  // svelte-ignore state_referenced_locally
  let flow = $state.raw(initial);
  let selected = $state<string | null>(null);
  // svelte-ignore state_referenced_locally
  let shown = $state(view);
</script>

<div style="width: 1000px; height: 560px">
  <FlowEditor bind:flow bind:selected bind:view={shown} {blocks} {readonly} {layout} {validate} label="Journey" onchange={(f) => changes.push(f)}>
    {#snippet panel(node)}<p data-testid="panel">Editing {node.id}</p>{/snippet}
  </FlowEditor>
</div>
<output data-testid="state">{selected ?? '-'}|{flow.nodes.map((n) => n.id).join(',')}|{flow.edges.map((e) => `${e.fromNode}.${e.fromPort}>${e.toNode}.${e.toPort}`).join(',')}|{shown}</output>
