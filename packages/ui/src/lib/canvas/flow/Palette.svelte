<script lang="ts" module>
  import type { IconComponent } from '../../types.js';

  /** One entry of a `Palette`: what it adds. */
  export interface PaletteItem {
    id: string;
    label: string;
    icon?: IconComponent;
    /** One line for the tooltip. */
    description?: string;
  }
</script>

<script lang="ts">
  import { ChevronsLeft, ChevronsRight, Shapes } from '@lucide/svelte';
  import { rovingFocus } from '../../primitives/index.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { flowEditor } from '../../i18n/groups/flowEditor.js';
  import Tooltip from '../../components/Tooltip/Tooltip.svelte';
  import { storageGet, storageSet } from '../../utils/local-storage.js';
  import './flow.css';

  /**
   * A vertical rail of things to add to a canvas: a click, Enter or Space calls `onadd(id)`; a pointer drag carries
   * the id as `dragType` data for the canvas's `drop` handler (`api().clientToWorld(e.clientX, e.clientY)` places it).
   * The drag is pointer only; the click is the keyboard and touch way to add.
   */
  interface Props {
    items: PaletteItem[];
    /** An item was chosen by click, Enter or Space. */
    onadd: (id: string) => void;
    /** The `DataTransfer` type a drag carries the item id in. @default 'application/x-ca-block' */
    dragType?: string;
    /** Labels shown beside the icons. Bindable; unbound, the choice is remembered in `localStorage`. */
    expanded?: boolean;
    /** Accessible name of the rail. Default: "Blocks" (localized). */
    label?: string;
    class?: string;
  }

  const KEY = 'ca-flow:rail';
  let { items, onadd, dragType = 'application/x-ca-block', expanded = $bindable(storageGet(KEY, false)), label, class: className = '' }: Props = $props();

  const t = useMessages(flowEditor);
  let root = $state<HTMLElement>();

  function toggle() {
    expanded = !expanded;
    storageSet(KEY, expanded);
  }

  $effect(() => (root ? rovingFocus(root, { selector: 'button', orientation: 'vertical', loop: false }) : undefined));

  function dragstart(e: DragEvent, id: string) {
    e.dataTransfer?.setData(dragType, id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
  }
</script>

<div bind:this={root} class="ca-flow__rail {className}" data-expanded={expanded ? '' : undefined} role="toolbar" aria-orientation="vertical" aria-label={label ?? t().flowEditor.palette}>
  <button type="button" class="ca-flow__rail-btn" aria-expanded={expanded} aria-label={expanded ? t().flowEditor.collapsePalette : t().flowEditor.expandPalette} onclick={toggle}>
    {#if expanded}<ChevronsLeft size={18} />{:else}<ChevronsRight size={18} />{/if}
  </button>
  {#each items as item (item.id)}
    {@const Icon = item.icon ?? Shapes}
    <Tooltip content={item.description ? `${item.label}: ${item.description}` : t().flowEditor.paletteHint(item.label)} side="right">
      {#snippet triggerChild(props)}
        <button {...props} type="button" class="ca-flow__rail-btn" data-block={item.id} draggable="true" ondragstart={(e) => dragstart(e, item.id)} onclick={() => onadd(item.id)}>
          <Icon size={18} />
          <span class={expanded ? 'ca-flow__rail-label' : 'ca-sr-only'}>{item.label}</span>
        </button>
      {/snippet}
    </Tooltip>
  {/each}
</div>
