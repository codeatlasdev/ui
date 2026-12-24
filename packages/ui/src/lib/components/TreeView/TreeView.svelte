<script lang="ts" module>
  export interface TreeNode {
    id: string;
    label: string;
    /** Loaded children. Omit and set `hasChildren` to load them on first expand. */
    children?: TreeNode[];
    hasChildren?: boolean;
    disabled?: boolean;
  }
</script>

<script lang="ts" generics="N extends TreeNode = TreeNode">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { createTypeahead } from '../../primitives/typeahead.js';
  import { ChevronRight } from '@lucide/svelte';
  import Spinner from '../Spinner/Spinner.svelte';
  import './tree-view.css';

  /** Other attributes go to the root `<ul>`. */
  interface Props extends Omit<HTMLAttributes<HTMLUListElement>, 'aria-label' | 'onselect' | 'class' | 'role'> {
    nodes: N[];
    /** Accessible name of the tree. */
    'aria-label': string;
    /** Bindable selected node id. */
    selected?: string;
    /** Bindable expanded node ids. */
    expanded?: string[];
    /** Loads a node's children on first expand (lazy tree). */
    loadChildren?: (node: N) => Promise<N[]>;
    onselect?: (node: N) => void;
    /**
     * Draws the inside of a row (an amount, a bar, a trailing button); the row grows with it. `label` stays the
     * row's accessible name and its type-ahead text, and the rest is read as its description. A press on a
     * button or link inside the row does not select or toggle it.
     */
    item?: Snippet<[N]>;
    class?: string;
  }

  let {
    nodes,
    'aria-label': ariaLabel,
    selected = $bindable(),
    expanded = $bindable([]),
    loadChildren,
    onselect,
    item,
    class: className = '',
    ...rest
  }: Props = $props();

  // Children fetched by loadChildren, by node id.
  let loaded = $state<Record<string, N[]>>({});
  const uid = $props.id();
  let loading = $state<Record<string, boolean>>({});
  let focusId = $state<string | undefined>();

  const kids = (n: N) => (n.children as N[] | undefined) ?? loaded[`#${n.id}`];
  const branch = (n: N) => !!(n.children?.length || n.hasChildren);
  const isOpen = (n: N) => expanded.includes(n.id);

  /** Visible nodes in document order, with their parent: what the arrow keys walk. */
  const visible = $derived.by(() => {
    const out: { node: N; parent?: N }[] = [];
    const walk = (list: N[], parent?: N) => {
      for (const node of list) {
        out.push({ node, parent });
        if (isOpen(node)) walk(kids(node) ?? [], node);
      }
    };
    walk(nodes);
    return out;
  });
  // Tab lands on the selected node, else the first.
  const tabId = $derived(focusId ?? (visible.some((v) => v.node.id === selected) ? selected : visible[0]?.node.id));

  async function open(n: N) {
    if (!branch(n) || isOpen(n)) return;
    expanded = [...expanded, n.id];
    if (!kids(n) && loadChildren) {
      loading[`#${n.id}`] = true;
      try {
        loaded[`#${n.id}`] = await loadChildren(n);
      } finally {
        loading[`#${n.id}`] = false;
      }
    }
  }
  function close(n: N) {
    expanded = expanded.filter((id) => id !== n.id);
  }
  function pick(n: N) {
    if (n.disabled) return;
    selected = n.id;
    onselect?.(n);
  }

  let root = $state<HTMLElement>();
  function focusNode(id: string | undefined) {
    if (!id) return;
    focusId = id;
    root?.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(id)}"]`)?.focus();
  }

  const typeahead = createTypeahead<string>(
    () => visible.map((v) => ({ el: v.node.id, text: v.node.label })),
    focusNode,
    500,
    () => focusId,
  );

  function onkeydown(e: KeyboardEvent, n: N, parent?: N) {
    const i = visible.findIndex((v) => v.node.id === n.id);
    const move = (to: number) => focusNode(visible[Math.max(0, Math.min(visible.length - 1, to))]?.node.id);
    switch (e.key) {
      case 'ArrowDown': move(i + 1); break;
      case 'ArrowUp': move(i - 1); break;
      case 'Home': move(0); break;
      case 'End': move(visible.length - 1); break;
      case 'ArrowRight':
        if (!branch(n)) return;
        if (!isOpen(n)) void open(n);
        else focusNode(kids(n)?.[0]?.id);
        break;
      case 'ArrowLeft':
        if (branch(n) && isOpen(n)) close(n);
        else if (parent) focusNode(parent.id);
        else return;
        break;
      case 'Enter':
      case ' ':
        pick(n);
        break;
      default:
        typeahead(e);
        return;
    }
    e.preventDefault();
  }
</script>

{#snippet level(list: N[], depth: number, parent?: N)}
  {#each list as node, i (node.id)}
    {@const isBranch = branch(node)}
    {@const isExpanded = isOpen(node)}
    <li
      role="treeitem"
      class="ca-tree__item"
      data-node-id={node.id}
      aria-level={depth}
      aria-setsize={list.length}
      aria-posinset={i + 1}
      aria-expanded={isBranch ? isExpanded : undefined}
      aria-selected={selected === node.id}
      aria-disabled={node.disabled ? 'true' : undefined}
      aria-busy={loading[`#${node.id}`] ? 'true' : undefined}
      aria-label={item ? node.label : undefined}
      aria-describedby={item ? `${uid}-${node.id}` : undefined}
      tabindex={tabId === node.id ? 0 : -1}
      onfocus={(e) => { if (e.target === e.currentTarget) focusId = node.id; }}
      onkeydown={(e) => { if (e.target === e.currentTarget) onkeydown(e, node, parent); }}
      onclick={(e) => { e.stopPropagation(); if ((e.target as Element).closest('a, button, input, label, select')) return; if (isBranch) (isExpanded ? close(node) : void open(node)); pick(node); focusNode(node.id); }}
    >
      <span class="ca-tree__row" style="--ca-tree-depth:{depth - 1}">
        <span class="ca-tree__toggle" aria-hidden="true">
          {#if loading[`#${node.id}`]}<Spinner size={14} />{:else if isBranch}<ChevronRight size={16} />{/if}
        </span>
        {#if item}
          <span class="ca-tree__content" id="{uid}-{node.id}">{@render item(node)}</span>
        {:else}
          <span class="ca-tree__label">{node.label}</span>
        {/if}
      </span>
      {#if isBranch && isExpanded && kids(node)?.length}
        <ul role="group" class="ca-tree__group">{@render level(kids(node) ?? [], depth + 1, node)}</ul>
      {/if}
    </li>
  {/each}
{/snippet}

<ul {...rest} bind:this={root} role="tree" aria-label={ariaLabel} class="ca-tree {className}">
  {@render level(nodes, 1)}
</ul>
