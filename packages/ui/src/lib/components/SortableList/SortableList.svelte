<script lang="ts" module>
  import type { Snippet } from 'svelte';

  export interface SortableListReorder {
    id: string;
    from: number;
    to: number;
  }

  export interface SortableListRowState {
    /** This row is being dragged. */
    dragging: boolean;
    index: number;
    count: number;
  }
</script>

<script lang="ts" generics="T">
  import { EllipsisVertical, GripVertical } from '@lucide/svelte';
  import { sortableList } from '../../i18n/groups/sortableList.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import type { DndDropEvent } from '../../primitives/dnd.js';
  import { useDnd } from '../../primitives/dnd.svelte.js';
  import { announce } from '../../utils/announce.js';
  import DndLayer from '../DragAndDrop/DndLayer.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import Button from '../Button/Button.svelte';
  import Dialog from '../Dialog/Dialog.svelte';
  import TextField from '../TextField/TextField.svelte';

  interface Props {
    items: T[];
    /** Stable id of an item. */
    getId: (item: T) => string;
    /**
     * A row moved (drag, keyboard or the "Reorder" menu). Apply it to your data: the list does not
     * reorder `items` itself, so you can persist first and roll back on failure.
     */
    onreorder: (move: SortableListReorder) => void;
    /** Accessible name of the list. */
    label: string;
    /** Name of a row, for the handle, the menu and the announcements. Default: the row's text. */
    getLabel?: (item: T) => string;
    /** Row content. The grip and the reorder menu are the list's. */
    item: Snippet<[T, SortableListRowState]>;
    /**
     * `false` takes the grip and every move item away (a list that cannot reorder: one row, or no `onreorder`).
     * Rows still carry `menuItems`. Default true.
     */
    reorderable?: boolean;
    /** Turns dragging off and hides the grip while the menu keeps "Move to position…" (a filtered view, where a drop index is not the real one). Default false. */
    dragDisabled?: boolean;
    /**
     * Size of the whole list when `items` is a filtered view of it. Rows then report their real position
     * (`position`) of this total, and the menu offers only "Move to position…". Default `items.length`.
     */
    total?: number;
    /** Real 1-based position of a row in the whole list. Default: its index + 1. Needed with `total`. */
    position?: (item: T, index: number) => number;
    /** `rows`: flat 44px rows with a hairline between them (a settings list); `cards` (default): each row a bordered card. */
    variant?: 'cards' | 'rows';
    /** More items for the row's menu, after the move items. With them the menu button is named "More actions for X". */
    menuItems?: Snippet<[T, SortableListRowState]>;
    /** Heading level is the app's: the list renders none. */
    class?: string;
  }

  let {
    items,
    getId,
    onreorder,
    label,
    getLabel,
    item,
    reorderable = true,
    dragDisabled = false,
    total,
    position,
    variant = 'cards',
    menuItems,
    class: className = '',
  }: Props = $props();

  const size = $derived(total ?? items.length);
  const filtered = $derived(size !== items.length);
  const draggable = $derived(reorderable && !dragDisabled && size > 1);
  /** Real 0-based index of the row at `index`. */
  const real = (index: number) => (position ? position(items[index], index) - 1 : index);

  const t = useMessages(sortableList);
  const dnd = useDnd();
  const uid = $props.id();
  let root = $state<HTMLElement>();

  const nameOf = (id: string) => {
    const hit = items.find((x) => getId(x) === id);
    if (hit && getLabel) return getLabel(hit);
    const el = root?.querySelector(`[data-dnd-item="${CSS.escape(id)}"] .ca-sortable__content`);
    return (el?.textContent ?? id).trim().replace(/\s+/g, ' ') || id;
  };

  function ondrop(e: DndDropEvent) {
    if (e.from.index === e.to.index) return;
    onreorder({ id: e.id, from: e.from.index, to: e.to.index });
  }

  /** The non-drag path: menu moves are announced here, drag and keyboard moves by the engine. */
  function moveTo(id: string, from: number, to: number) {
    const target = Math.max(0, Math.min(size - 1, to));
    if (target === from) return;
    onreorder({ id, from, to: target });
    announce(t().sortableList.moved(nameOf(id), target + 1, size));
  }

  // "Move to position…" (WCAG 2.5.7: a single-pointer alternative that scales to a long list).
  let asking = $state<{ id: string; from: number } | undefined>();
  let typed = $state('');
  const wanted = $derived(Number(typed));
  // A number input binds as a number: read it as text.
  const valid = $derived(String(typed).trim() !== '' && Number.isInteger(wanted) && wanted >= 1 && wanted <= size);
  function ask(id: string, from: number) {
    typed = String(from + 1);
    asking = { id, from };
  }
  function confirmMove() {
    if (!asking || !valid) return;
    moveTo(asking.id, asking.from, wanted - 1);
    asking = undefined;
  }
</script>

<DndLayer {dnd} />
<ul
  bind:this={root}
  class="ca-sortable {className}"
  data-variant={variant}
  aria-label={label}
  {@attach dnd.sortable(() => ({
    id: uid,
    label,
    drop: 'position',
    disabled: !draggable,
    handle: '.ca-sortable__grip',
    getItems: () => items.map(getId),
    getLabel: nameOf,
    onDrop: ondrop,
  }))}
>
  {#each items as it, index (getId(it))}
    {@const id = getId(it)}
    {@const at = real(index)}
    {@const state = { dragging: dnd.active === id, index, count: items.length }}
    <li
      class="ca-sortable__row"
      data-dnd-item={id}
      data-dragging={dnd.active === id ? '' : undefined}
      aria-posinset={at + 1}
      aria-setsize={size}
    >
      {#if draggable}
        <button
          type="button"
          class="ca-sortable__grip"
          aria-label={t().sortableList.move(nameOf(id))}
          aria-describedby={dnd.instructionsId}
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>
      {/if}
      <div class="ca-sortable__content">
        {@render item(it, state)}
      </div>
      {#if (reorderable && size > 1) || menuItems}
        <DropdownMenu side="bottom" align="end">
          {#snippet triggerChild(props)}
            <button
              type="button"
              class="ca-sortable__menu"
              aria-label={menuItems ? t().sortableList.more(nameOf(id)) : t().sortableList.reorder(nameOf(id))}
              {...props}
            >
              <EllipsisVertical size={16} aria-hidden="true" />
            </button>
          {/snippet}
          {#if reorderable && size > 1}
            {#if !filtered}
              <DropdownMenuItem disabled={index === 0} onclick={() => moveTo(id, index, 0)}>
                {t().sortableList.moveFirst}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === 0} onclick={() => moveTo(id, index, index - 1)}>
                {t().sortableList.moveUp}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === items.length - 1} onclick={() => moveTo(id, index, index + 1)}>
                {t().sortableList.moveDown}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === items.length - 1} onclick={() => moveTo(id, index, items.length - 1)}>
                {t().sortableList.moveLast}
              </DropdownMenuItem>
            {/if}
            {#if size > 2}
              <DropdownMenuItem onclick={() => ask(id, at)}>{t().sortableList.moveToPosition}</DropdownMenuItem>
            {/if}
          {/if}
          {@render menuItems?.(it, state)}
        </DropdownMenu>
      {/if}
    </li>
  {/each}
</ul>

<Dialog
  open={!!asking}
  onOpenChange={(o) => !o && (asking = undefined)}
  size="sm"
  title={asking ? t().sortableList.moveToPositionTitle(nameOf(asking.id)) : ''}
>
  <form
    id="{uid}-position"
    onsubmit={(e) => {
      e.preventDefault();
      confirmMove();
    }}
  >
    <TextField
      type="number"
      min={1}
      max={size}
      inputmode="numeric"
      label={t().sortableList.position}
      description={t().sortableList.positionHint(size)}
      bind:value={typed}
    />
  </form>
  {#snippet actions()}
    <Button variant="ghost" onclick={() => (asking = undefined)}>{t().sortableList.cancel}</Button>
    <Button type="submit" form="{uid}-position" disabled={!valid}>{t().sortableList.moveConfirm}</Button>
  {/snippet}
</Dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-sortable {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .ca-sortable__row {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--ca-space-1);
    padding: var(--ca-space-2);
    border: var(--ca-border-width) solid var(--ca-edge-surface);
    border-radius: var(--ca-radius-md);
    background: var(--ca-surface-raised);
  }
  .ca-sortable__row[data-dragging] { opacity: 0.5; }
  .ca-sortable__content { flex: 1; min-width: 0; }

  .ca-sortable__grip,
  .ca-sortable__menu {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--ca-space-6);
    min-height: var(--ca-space-8);
    border-radius: var(--ca-radius-sm);
    color: var(--ca-text-hint);
    cursor: pointer;
    /* `all: unset` clears the core ring: take it back, drawn inside the control. */
    outline: revert-layer;
    outline-offset: revert-layer;
    --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
  }
  .ca-sortable__grip { cursor: grab; touch-action: none; }
  .ca-sortable__grip:hover,
  .ca-sortable__menu:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }

  /* Touch: the grip starts a drag at once (no hold) and both controls meet the touch target. */
  @media (pointer: coarse) {
    .ca-sortable__grip,
    .ca-sortable__menu { width: var(--ca-touch-target); min-height: var(--ca-touch-target); }
  }

  /* rows: a settings list. Flat 44px rows, a hairline between them, nothing is drawn around a row. */
  .ca-sortable[data-variant='rows'] { gap: 0; }
  .ca-sortable[data-variant='rows'] .ca-sortable__row {
    align-items: center;
    min-height: var(--ca-touch-target);
    padding: 0 var(--ca-space-1);
    border: none;
    border-radius: 0;
    background: transparent;
    box-shadow: inset 0 calc(var(--ca-border-width) * -1) 0 var(--ca-edge-separator);
    /* A long list paints only what is near the window; the fixed size keeps the scroll height true. */
    content-visibility: auto;
    contain-intrinsic-size: auto var(--ca-touch-target);
  }

  @media (forced-colors: active) {
    .ca-sortable__row { border-color: CanvasText; }
  }
}
</style>
