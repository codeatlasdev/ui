<script lang="ts" generics="T">
  /**
   * OrgChart: a hierarchy from a flat list. Cards joined by lines where there is room, a nested list on a phone.
   * `role="tree"`: arrows move, Enter chooses. The chart scrolls, drags, zooms and fits without going under a
   * readable size. `getLabel` adds a search; `onmove` adds moving by drag, by the card's button or the `M` key.
   *
   *   <OrgChart nodes={team} getId={(p) => p.id} parentId={(p) => p.managerId} label="Team">
   *     {#snippet node(person)}<UserCell name={person.name} note={person.role} />{/snippet}
   *   </OrgChart>
   */
  import { ChevronDown, GripVertical, Maximize, Minus, Plus } from '@lucide/svelte';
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
  import { devWarn } from '../../utils/dev-warn.js';
  import { orgDrag } from './drag.svelte.js';
  import { centre, clampZoom, fitChart } from './fit.js';
  import { type OrgMove, orgMoving } from './move.svelte.js';
  import { openState } from './open-state.svelte.js';
  import OrgDragging from './OrgDragging.svelte';
  import OrgMoveDialog from './OrgMove.svelte';
  import OrgSearch from './OrgSearch.svelte';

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
    /** A card's name: adds the search, and names the card in the move list. */
    getLabel?: (item: T) => string;
    /** Turns moving on. Change `nodes` (and offer undo) in answer: the chart moves nothing by itself. */
    onmove?: (move: OrgMove<T>) => void;
    /** `true`, or why `item` cannot go under `parent` (`null`: top level). Its own reports are refused already. */
    canDrop?: (item: T, parent: T | null) => true | string;
    /** `auto` (default): `chart` when the box is at least 40rem wide, else `list`. */
    layout?: 'auto' | 'chart' | 'list';
    loading?: boolean;
    /** Shown when `nodes` is empty. */
    empty?: Snippet;
    class?: string;
  }

  let { nodes, getId, parentId, node, label, expanded = $bindable(), onselect, getLabel, onmove, canDrop, layout = 'auto', loading = false, empty, class: className = '', ...rest }: Props = $props();

  const t = useMessages(orgChart);
  const uid = $props.id();
  const forest = $derived(orgForest(nodes, getId, parentId));
  const open = openState<T>({ forest: () => forest, expanded: () => expanded, setExpanded: (ids) => (expanded = ids) });
  const visible = $derived(open.visible);
  const nameOf = (item: T) => getLabel?.(item) ?? getId(item);
  const moving = orgMoving<T>({ all: () => open.all, name: nameOf, canDrop: () => canDrop, onmove: () => onmove, words: () => t().orgChart });
  const drag = orgDrag({ move: (id, to) => void moving.move(id, to) });
  let movingId = $state<string>();
  if (untrack(() => onmove && !getLabel)) devWarn('org-chart-label', '<OrgChart onmove> needs `getLabel`, or cards are named by their id.');

  let width = $state(0);
  let root = $state<HTMLElement>();
  let view = $state<HTMLElement>();
  let tree = $state<HTMLElement>();
  let zoom = $state(1);
  // The server and the first paint are the phone's: a list never overflows.
  const chart = $derived(layout === 'chart' || (layout === 'auto' && width >= 640));

  let focusId = $state<string>();
  let selected = $state<string>();
  const tabId = $derived(visible.some((v) => v.n.id === focusId) ? focusId : visible[0]?.n.id);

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
    if (onmove && (e.key.toLowerCase() === 'm' || e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) {
      e.preventDefault();
      return void (movingId = n.id);
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return pick(n);
    }
    const move = orgKey(e.key, visible.findIndex((v) => v.n.id === n.id), visible, chart, open.isOpen(n));
    if (!move) return;
    e.preventDefault();
    if (move.open !== undefined) open.set(n, move.open);
    if (move.to) void focus(move.to);
  }

  const fit = () => view && tree && fitChart({ view, tree, open, setZoom: (z) => (zoom = z) });
  async function found(id: string | undefined) {
    selected = id;
    if (id === undefined) return;
    open.reveal(id);
    focusId = id;
    await tick();
    root?.querySelector(`[data-node-id="${CSS.escape(id)}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }
  $effect(() => {
    if (!chart) return untrack(() => void (zoom = 1));
    untrack(() => centre(view));
  });
</script>

{#snippet level(list: OrgNode<T>[], depth: number)}
  {#each list as n, i (n.id)}
    {@const branch = n.children.length > 0}
    {@const shown = branch && open.isOpen(n)}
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
        aria-expanded={branch ? shown : undefined}
        aria-selected={selected === n.id}
        aria-labelledby="{uid}-{n.id}"
        tabindex={tabId === n.id ? 0 : -1}
        aria-keyshortcuts={onmove ? 'M' : undefined}
        data-dragging={drag.current?.id === n.id ? '' : undefined}
        data-drop={drag.current && drag.current.over === n.id && drag.current.id !== n.id ? (moving.why(drag.current.id, n.id) === true ? 'yes' : 'no') : undefined}
        onfocus={(e) => e.target === e.currentTarget && (focusId = n.id)}
        onkeydown={(e) => onkeydown(e, n)}
        onclick={(e) => { if (!(e.target as Element).closest('a, button, input')) { pick(n); void focus(n.id); } }}
      >
        {#if onmove}
          <button type="button" class="ca-org__grip" tabindex="-1" data-org-grip={n.id} aria-label={t().orgChart.move(nameOf(n.item))} onclick={() => !drag.justDragged() && (movingId = n.id)}>
            <GripVertical size={16} aria-hidden="true" />
          </button>
        {/if}
        <div class="ca-org__body" id="{uid}-{n.id}">{@render node(n.item)}</div>
        {#if branch}
          <!-- A pointer's way to fold a team; the keyboard uses the arrows on the card. -->
          <button type="button" class="ca-org__toggle" tabindex="-1" aria-label="{shown ? t().orgChart.collapse : t().orgChart.expand} ({t().orgChart.reports(n.children.length)})" onclick={() => (open.set(n, !shown), void focus(n.id))}>
            {#if !shown}<span aria-hidden="true">{n.children.length}</span>{/if}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        {/if}
      </div>
      {#if shown}
        <ul role="group" class="ca-org__group">{@render level(n.children, depth + 1)}</ul>
      {/if}
    </li>
  {/each}
{/snippet}

<div {...rest} bind:this={root} bind:clientWidth={width} {@attach drag.attach()} class="ca-org {className}" data-layout={chart ? 'chart' : 'list'} aria-busy={loading || undefined}>
  {#if loading}
    <span class="ca-sr-only" role="status">{t().orgChart.loading}</span>
    {#each [0, 1, 2] as i (i)}<Skeleton variant="rectangular" class="ca-org__skeleton" />{/each}
  {:else if !forest.length}
    <div class="ca-org__empty">{#if empty}{@render empty()}{:else}{t().orgChart.empty}{/if}</div>
  {:else}
    {#if getLabel}<OrgSearch people={() => open.all.map((r) => ({ id: r.n.id, label: nameOf(r.n.item) }))} onfound={found} />{/if}
    {#if chart}
      <div class="ca-org__tools" role="group" aria-label={t().orgChart.zoom}>
        <IconButton variant="ghost" size="sm" aria-label={t().orgChart.zoomOut} onclick={() => (zoom = clampZoom(zoom - 0.1))}><Minus size={16} aria-hidden="true" /></IconButton>
        <output class="ca-org__percent">{Math.round(zoom * 100)}%</output>
        <IconButton variant="ghost" size="sm" aria-label={t().orgChart.zoomIn} onclick={() => (zoom = clampZoom(zoom + 0.1))}><Plus size={16} aria-hidden="true" /></IconButton>
        <Button variant="ghost" size="sm" onclick={fit}>{#snippet leading()}<Maximize size={16} />{/snippet}{t().orgChart.fit}</Button>
      </div>
    {/if}
    {#if drag.current}<OrgDragging drag={drag.current} name={moving.name} why={moving.why} />{/if}
    <div bind:this={view} class="ca-org__view" {@attach dragScroll()}>
      <ul bind:this={tree} class="ca-org__tree" role="tree" aria-label={label} style="--_org-zoom:{zoom}">
        {@render level(forest, 1)}
      </ul>
    </div>
    <OrgMoveDialog bind:id={movingId} rows={() => open.all} name={nameOf} {moving} onmoved={found} />
  {/if}
</div>
