<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useDnd } from '../../primitives/dnd.svelte.js';
  import type { DndDropEvent } from '../../primitives/dnd.js';
  import DndLayer from '../DragAndDrop/DndLayer.svelte';
  import type { NavReorderEvent } from './types.js';
  import { setRailListContext } from './rail-icon-context.js';

  /**
   * RailList: the `<ul>` of a `RailIcon` rail, reorderable. Give every tile the `id` listed in `ids`; a tile lifts
   * with Space (arrows move it, Space drops, Escape cancels) or with press-and-hold on touch and a drag with the
   * mouse. It never reorders `ids` itself: commit the move in your state in `onReorder`. Opt-in drag engine:
   * a rail that does not reorder uses a plain `<ul>`.
   */
  interface Props {
    /** Accessible name of the list ("Communities"). */
    label: string;
    /** Ids of the tiles, in the order they render. */
    ids: readonly string[];
    /** A tile was dropped somewhere else: `{ id, from, to }`. Not called when it lands where it started. */
    onReorder: (e: NavReorderEvent) => void;
    children: Snippet;
    class?: string;
  }
  let { label, ids, onReorder, children, class: className = '' }: Props = $props();

  const dnd = useDnd();
  setRailListContext({ instructionsId: dnd.instructionsId });
  let list = $state<HTMLElement | null>(null);

  const nameOf = (id: string) =>
    list?.querySelector<HTMLElement>(`[data-dnd-item="${CSS.escape(id)}"]`)?.dataset.caLabel ?? id;

  function drop(e: DndDropEvent) {
    if (e.from.index === e.to.index) return;
    onReorder({ id: e.id, from: e.from.index, to: e.to.index });
  }
</script>

<DndLayer {dnd} />
<ul
  bind:this={list}
  class="ca-rail-list {className}"
  aria-label={label}
  {@attach dnd.sortable(() => ({
    id: label,
    label,
    axis: 'y',
    getItems: () => ids,
    getLabel: nameOf,
    handle: '.ca-rail-icon__tile',
    // Enter follows the link; Space lifts.
    liftKeys: [' '],
    onDrop: drop,
  }))}
>
  {@render children()}
</ul>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-rail-list) {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ca-space-2);
      width: 100%;
      margin: 0;
      padding: 0;
      list-style: none;
    }
}
</style>
