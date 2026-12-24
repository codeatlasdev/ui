<script lang="ts">
  import { AlertTriangle, Plus, Trash2, X } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { flowEditor } from '../../i18n/groups/flowEditor.js';
  import Button from '../../components/Button/Button.svelte';
  import IconButton from '../../components/Button/IconButton.svelte';
  import { topologicalOrder } from '../core/ports.js';
  import type { CanvasDoc, CanvasNode } from '../core/types.js';
  import { type Blocks, type Endpoint, type IsValidConnection, blockOf, portsOf, validTargets } from './blocks.js';
  import '../../components/field-ring.css';
  import './flow.css';

  interface Props {
    flow: CanvasDoc;
    blocks: Blocks;
    /** The selected block (opens the panel). Bindable. */
    selected?: string | null;
    errors?: Record<string, string>;
    isValidConnection?: IsValidConnection;
    readonly?: boolean;
    /** Name of a node for the list; default its `data.title` or its block's label. */
    nodeLabel: (node: CanvasNode) => string;
    onadd: (type: string) => void;
    onremove: (id: string) => void;
    onconnect: (from: Endpoint, to: Endpoint) => void;
    ondisconnect: (edgeId: string) => void;
    onundo: () => void;
    onredo: () => void;
    class?: string;
  }

  let { flow, blocks, selected = $bindable(null), errors = {}, isValidConnection, readonly = false, nodeLabel, onadd, onremove, onconnect, ondisconnect, onundo, onredo, class: className = '' }: Props = $props();

  const t = useMessages(flowEditor);
  let root = $state<HTMLElement>();
  let addType = $state('');

  const byId = $derived(new Map(flow.nodes.map((n) => [n.id, n])));
  const ordered = $derived(
    topologicalOrder(flow.nodes.map((n) => n.id), flow.edges.map((e) => ({ from: e.fromNode, to: e.toNode })))
      .map((id) => byId.get(id))
      .filter((n): n is CanvasNode => n !== undefined)
  );
  const types = $derived(Object.entries(blocks).map(([value, b]) => ({ value, label: b.label })));

  function targetOptions(node: CanvasNode, port: string) {
    return validTargets(blocks, flow, { node: node.id, port }, isValidConnection).map((to) => {
      const n = byId.get(to.node) as CanvasNode;
      const ports = portsOf(blocks, n).filter((p) => p.kind === 'target');
      const suffix = ports.length > 1 ? ` (${ports.find((p) => p.id === to.port)?.label ?? to.port})` : '';
      return { value: `${to.node}\u0000${to.port}`, label: `${nodeLabel(n)}${suffix}` };
    });
  }

  async function remove(id: string) {
    const i = ordered.findIndex((n) => n.id === id);
    const next = ordered[i + 1] ?? ordered[i - 1];
    onremove(id);
    // Focus never falls to <body>: it moves to the neighbouring row, or to the add control.
    await tick();
    const target = (next && root?.querySelector<HTMLElement>(`[data-row="${CSS.escape(next.id)}"] [data-row-main]`)) ?? root?.querySelector<HTMLElement>('[data-add] button');
    target?.focus();
  }

  function keydown(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || (e.target as Element).closest('input, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') {
      e.preventDefault();
      if (e.shiftKey) onredo();
      else onundo();
    } else if (k === 'y') {
      e.preventDefault();
      onredo();
    }
  }
</script>

<!-- The shortcut belongs to the whole list: it only listens to keys that bubble from its controls. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section bind:this={root} class="ca-flow__list {className}" aria-label={t().flowEditor.listLabel} onkeydown={keydown}>
  {#if !readonly}
    <div class="ca-flow__add" data-add>
      <select class="ca-flow__select" data-ca-field-ring aria-label={t().flowEditor.blockType} bind:value={addType}>
        <option value="">{t().flowEditor.addBlock}</option>
        {#each types as type (type.value)}<option value={type.value}>{type.label}</option>{/each}
      </select>
      <Button size="sm" variant="filled" disabled={!addType} onclick={() => addType && onadd(addType)}>{#snippet leading()}<Plus size={16} />{/snippet}{t().flowEditor.add}</Button>
    </div>
  {/if}
  {#if ordered.length === 0}
    <p class="ca-flow__empty">{t().flowEditor.empty}</p>
  {:else}
    <ol class="ca-flow__rows">
      {#each ordered as n (n.id)}
        {@const outs = portsOf(blocks, n).filter((p) => p.kind === 'source')}
        {@const Icon = blockOf(blocks, n.type)?.icon}
        <li class="ca-flow__row" data-row={n.id} data-selected={selected === n.id ? '' : undefined} data-error={errors[n.id] ? '' : undefined}>
          <div class="ca-flow__row-head">
            <button type="button" class="ca-flow__row-main" data-row-main aria-pressed={selected === n.id} onclick={() => (selected = selected === n.id ? null : n.id)}>
              {#if Icon}<Icon size={18} />{/if}
              <span class="ca-flow__row-title">{nodeLabel(n)}</span>
              <span class="ca-flow__row-type">{blockOf(blocks, n.type)?.label ?? n.type}</span>
            </button>
            {#if !readonly}
              <IconButton variant="ghost" size="sm" tone="danger" aria-label={t().flowEditor.remove(nodeLabel(n))} onclick={() => remove(n.id)}><Trash2 size={16} /></IconButton>
            {/if}
          </div>
          {#if errors[n.id]}
            <p class="ca-flow__row-error"><AlertTriangle size={16} />{errors[n.id]}</p>
          {/if}
          {#if outs.length}
            <ul class="ca-flow__outs" aria-label={t().flowEditor.outputs}>
              {#each outs as out (out.id)}
                {@const edges = flow.edges.filter((e) => e.fromNode === n.id && e.fromPort === out.id)}
                <li class="ca-flow__out">
                  <span class="ca-flow__out-label">{out.label ?? out.id}</span>
                  {#each edges as e (e.id)}
                    {@const to = byId.get(e.toNode)}
                    <span class="ca-flow__link">
                      <button type="button" class="ca-flow__link-go" onclick={() => (selected = e.toNode)}>{to ? nodeLabel(to) : e.toNode}</button>
                      {#if !readonly}
                        <IconButton variant="ghost" size="sm" aria-label={t().flowEditor.disconnect(to ? nodeLabel(to) : e.toNode)} onclick={() => ondisconnect(e.id)}><X size={14} /></IconButton>
                      {/if}
                    </span>
                  {/each}
                  {#if !readonly}
                    {@const options = targetOptions(n, out.id)}
                    {#if options.length}
                      <!-- Reset to the placeholder after each choice: keyed on the edge count, so it is a fresh control per connection. -->
                      {#key flow.edges.length}
                        <select
                          class="ca-flow__select" data-ca-field-ring
                          aria-label="{t().flowEditor.connectFrom(nodeLabel(n))} {out.label ?? out.id}"
                          onchange={(e) => {
                            const [node, port] = e.currentTarget.value.split('\u0000');
                            onconnect({ node: n.id, port: out.id }, { node, port });
                          }}
                        >
                          <option value="">{t().flowEditor.connectTo}</option>
                          {#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
                        </select>
                      {/key}
                    {/if}
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
        </li>
      {/each}
    </ol>
  {/if}
</section>
