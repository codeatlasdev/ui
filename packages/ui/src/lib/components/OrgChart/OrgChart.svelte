<script lang="ts" generics="T">
  /**
   * OrgChart: a hierarchy from a flat list. Cards joined by lines where there is room, a nested list on a phone
   * (`layout="auto"` picks by the width of its box). `role="tree"`: arrows move, Enter chooses. The wide chart
   * scrolls, drags with a mouse, zooms and fits in one press. Cycles and unknown parents never break it.
   *
   *   <OrgChart nodes={team} getId={(p) => p.id} parentId={(p) => p.managerId} label="Team">
   *     {#snippet node(person)}<UserCell name={person.name} note={person.role} />{/snippet}
   *   </OrgChart>
   */
  import { ChevronDown, Maximize, Minus, Plus } from '@lucide/svelte';
  import { tick, untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { orgChart } from '../../i18n/groups/orgChart.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import Skeleton from '../Skeleton/Skeleton.svelte';
  import { type OrgNode, orgForest } from './forest.js';
  import { orgKey } from './keys.js';
  import { dragScroll } from './drag-scroll.js';
  import './org-chart.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onselect'> {
    /** The flat list; the order of siblings is the order here. */
    nodes: readonly T[];
    getId: (item: T) => string;
    /** Id of the one above; `null`, `undefined` or an unknown id makes a root. */
    parentId: (item: T) => string | null | undefined;
    /** The inside of a card. */
    node: Snippet<[T]>;
    /** Accessible name of the tree. */
    label: string;
    /** Bindable ids of the cards whose reports show. Default: all of them. */
    expanded?: string[];
    /** A card was chosen (press or Enter). */
    onselect?: (item: T) => void;
    /** `auto` (default): `chart` when the box is at least 40rem wide, else `list`. */
    layout?: 'auto' | 'chart' | 'list';
    loading?: boolean;
    /** Shown when `nodes` is empty. */
    empty?: Snippet;
    class?: string;
  }

  let { nodes, getId, parentId, node, label, expanded = $bindable(), onselect, layout = 'auto', loading = false, empty, class: className = '', ...rest }: Props = $props();

  const t = useMessages(orgChart);
  const uid = $props.id();
  const forest = $derived(orgForest(nodes, getId, parentId));
  let closed = $state<string[]>([]);
  const isOpen = (n: OrgNode<T>) => (expanded ? expanded.includes(n.id) : !closed.includes(n.id));

  let width = $state(0);
  let root = $state<HTMLElement>();
  let view = $state<HTMLElement>();
  let tree = $state<HTMLElement>();
  let zoom = $state(1);
  // The server and the first paint are the phone's: a list never overflows.
  const chart = $derived(layout === 'chart' || (layout === 'auto' && width >= 640));
  $effect(() => {
    if (!root) return;
    const ro = new ResizeObserver(([entry]) => (width = entry!.contentRect.width));
    ro.observe(root);
    return () => ro.disconnect();
  });

  /** Visible cards in document order with their parent: what the keys walk. */
  const visible = $derived.by(() => {
    const out: { n: OrgNode<T>; parent?: OrgNode<T>; siblings: OrgNode<T>[] }[] = [];
    const walk = (list: OrgNode<T>[], parent?: OrgNode<T>) => {
      for (const n of list) {
        out.push({ n, parent, siblings: list });
        if (isOpen(n)) walk(n.children, n);
      }
    };
    walk(forest);
    return out;
  });
  let focusId = $state<string>();
  let selected = $state<string>();
  const tabId = $derived(visible.some((v) => v.n.id === focusId) ? focusId : visible[0]?.n.id);

  function setOpen(n: OrgNode<T>, open: boolean) {
    if (expanded) expanded = open ? [...expanded, n.id] : expanded.filter((id) => id !== n.id);
    else closed = open ? closed.filter((id) => id !== n.id) : [...closed, n.id];
  }
  async function focus(id: string) {
    focusId = id;
    await tick();
    root?.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(id)}"]`)?.focus();
  }
  function pick(n: OrgNode<T>) {
    selected = n.id;
    onselect?.(n.item);
  }

  function onkeydown(e: KeyboardEvent, n: OrgNode<T>) {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return pick(n);
    }
    const move = orgKey(e.key, visible.findIndex((v) => v.n.id === n.id), visible, chart, isOpen(n));
    if (!move) return;
    e.preventDefault();
    if (move.open !== undefined) setOpen(n, move.open);
    if (move.to) void focus(move.to);
  }

  const clamp = (z: number, floor = 0.2) => Math.min(1.5, Math.max(floor, z));
  async function fit() {
    if (!view || !tree) return;
    zoom = 1;
    await tick();
    // Fit goes below the buttons' floor: the whole chart is the point, however wide.
    const pad = 2 * (parseFloat(getComputedStyle(view).paddingLeft) || 0);
    zoom = clamp(Math.min(1, (view.clientWidth - pad) / tree.scrollWidth, (view.clientHeight - pad) / tree.scrollHeight) || 1, 0.02);
    view.scrollTo?.({ left: 0, top: 0 });
  }
  $effect(() => {
    if (!chart) return untrack(() => void (zoom = 1));
    // A wide chart opens on its roots, in the middle, not on its left edge.
    if (view) view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
  });
</script>

{#snippet level(list: OrgNode<T>[], depth: number)}
  {#each list as n, i (n.id)}
    {@const branch = n.children.length > 0}
    {@const open = branch && isOpen(n)}
    <li role="none" class="ca-org__item">
      <!-- The card is the tree item: the page's focus ring is drawn on it. -->
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div
        role="treeitem"
        class="ca-org__card"
        data-node-id={n.id}
        aria-level={depth}
        aria-setsize={list.length}
        aria-posinset={i + 1}
        aria-expanded={branch ? open : undefined}
        aria-selected={selected === n.id}
        aria-labelledby="{uid}-{n.id}"
        tabindex={tabId === n.id ? 0 : -1}
        onfocus={(e) => e.target === e.currentTarget && (focusId = n.id)}
        onkeydown={(e) => onkeydown(e, n)}
        onclick={(e) => { if (!(e.target as Element).closest('a, button, input')) { pick(n); void focus(n.id); } }}
      >
        <div class="ca-org__body" id="{uid}-{n.id}">{@render node(n.item)}</div>
        {#if branch}
          <!-- A pointer's way to fold a team; the keyboard uses the arrows on the card. -->
          <button type="button" class="ca-org__toggle" tabindex="-1" aria-label="{open ? t().orgChart.collapse : t().orgChart.expand} ({t().orgChart.reports(n.children.length)})" onclick={() => (setOpen(n, !open), void focus(n.id))}>
            {#if !open}<span aria-hidden="true">{n.children.length}</span>{/if}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        {/if}
      </div>
      {#if open}
        <ul role="group" class="ca-org__group">{@render level(n.children, depth + 1)}</ul>
      {/if}
    </li>
  {/each}
{/snippet}

<div {...rest} bind:this={root} class="ca-org {className}" data-layout={chart ? 'chart' : 'list'} aria-busy={loading || undefined}>
  {#if loading}
    <span class="ca-sr-only" role="status">{t().orgChart.loading}</span>
    {#each [0, 1, 2] as i (i)}<Skeleton variant="rectangular" class="ca-org__skeleton" />{/each}
  {:else if !forest.length}
    <div class="ca-org__empty">{#if empty}{@render empty()}{:else}{t().orgChart.empty}{/if}</div>
  {:else}
    {#if chart}
      <div class="ca-org__tools" role="group" aria-label={t().orgChart.zoom}>
        <IconButton variant="ghost" size="sm" aria-label={t().orgChart.zoomOut} onclick={() => (zoom = clamp(zoom - 0.1))}><Minus size={16} aria-hidden="true" /></IconButton>
        <output class="ca-org__percent">{Math.round(zoom * 100)}%</output>
        <IconButton variant="ghost" size="sm" aria-label={t().orgChart.zoomIn} onclick={() => (zoom = clamp(zoom + 0.1))}><Plus size={16} aria-hidden="true" /></IconButton>
        <Button variant="ghost" size="sm" onclick={fit}>{#snippet leading()}<Maximize size={16} />{/snippet}{t().orgChart.fit}</Button>
      </div>
    {/if}
    <div bind:this={view} class="ca-org__view" {@attach dragScroll()}>
      <ul bind:this={tree} class="ca-org__tree" role="tree" aria-label={label} style="--_org-zoom:{zoom}">
        {@render level(forest, 1)}
      </ul>
    </div>
  {/if}
</div>
