<script lang="ts">
  import { ChevronsLeft, ChevronsRight, Shapes } from '@lucide/svelte';
  import { rovingFocus } from '../../primitives/index.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { flowEditor } from '../../i18n/groups/flowEditor.js';
  import Tooltip from '../../components/Tooltip/Tooltip.svelte';
  import { storageGet, storageSet } from '../../utils/local-storage.js';
  import type { Blocks } from './blocks.js';
  import './flow.css';

  interface Props {
    blocks: Blocks;
    /** A block was chosen: by click, Enter or Space, or by drag onto the canvas (the drop calls `onadd` too). */
    onadd: (type: string) => void;
    class?: string;
  }

  let { blocks, onadd, class: className = '' }: Props = $props();

  const KEY = 'ca-flow:rail';
  const t = useMessages(flowEditor);
  let expanded = $state(storageGet(KEY, false));
  let root = $state<HTMLElement>();

  function toggle() {
    expanded = !expanded;
    storageSet(KEY, expanded);
  }

  $effect(() => (root ? rovingFocus(root, { selector: 'button', orientation: 'vertical', loop: false }) : undefined));

  // Dragging is pointer only; the click is the keyboard and touch way to add (documented).
  function dragstart(e: DragEvent, type: string) {
    e.dataTransfer?.setData('application/x-ca-block', type);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
  }
</script>

<div bind:this={root} class="ca-flow__rail {className}" data-expanded={expanded ? '' : undefined} role="toolbar" aria-orientation="vertical" aria-label={t().flowEditor.palette}>
  <button type="button" class="ca-flow__rail-btn" aria-expanded={expanded} aria-label={expanded ? t().flowEditor.collapsePalette : t().flowEditor.expandPalette} onclick={toggle}>
    {#if expanded}<ChevronsLeft size={18} />{:else}<ChevronsRight size={18} />{/if}
  </button>
  {#each Object.entries(blocks) as [type, spec] (type)}
    {@const Icon = spec.icon ?? Shapes}
    <Tooltip content={spec.description ? `${spec.label}: ${spec.description}` : t().flowEditor.paletteHint(spec.label)} side="right">
      {#snippet triggerChild(props)}
        <button {...props} type="button" class="ca-flow__rail-btn" data-block={type} draggable="true" ondragstart={(e) => dragstart(e, type)} onclick={() => onadd(type)}>
          <Icon size={18} />
          <span class={expanded ? 'ca-flow__rail-label' : 'ca-sr-only'}>{spec.label}</span>
        </button>
      {/snippet}
    </Tooltip>
  {/each}
</div>
