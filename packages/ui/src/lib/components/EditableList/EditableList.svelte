<script lang="ts" module>
  import type { Snippet } from 'svelte';

  export interface EditableListRowState {
    /** Position among the rows shown (0-based). */
    index: number;
    /** Real 1-based position in the whole list. */
    position: number;
  }
</script>

<script lang="ts" generics="T">
  import { onMount, tick } from 'svelte';
  import { Plus } from '@lucide/svelte';
  import { editableList } from '../../i18n/groups/editableList.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { toast } from '../../stores/toast.svelte.js';
  import { foldText } from '../../utils/search.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import '../bare-button.css';
  import Button from '../Button/Button.svelte';
  import Drawer from '../Drawer/Drawer.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuSeparator from '../DropdownMenu/DropdownMenuSeparator.svelte';
  import SearchField from '../SearchField/SearchField.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import SortableList, { type SortableListReorder } from '../SortableList/SortableList.svelte';
  import { mediaBelow } from '../Layout/breakpoints.js';

  interface Props {
    items: T[];
    /** Stable id of an item. */
    getId: (item: T) => string;
    /** Accessible name of the list; also its title. */
    label: string;
    /** Name of a row (the name column, the menu, the panel and the dialogs). Default: `searchText`, else the id. */
    getLabel?: (item: T) => string;
    /** Text the search matches (accents and case ignored). Default: `getLabel`. */
    searchText?: (item: T) => string;
    /** Text of the header's add button. Default: Add. */
    addLabel?: string;
    /**
     * The header button (`afterId` undefined, at the end) or a row's "Add below" (the id of that row). Create the
     * item in your data and return its id: the list opens it in the panel with its first field focused.
     */
    onadd?: (afterId?: string) => string | void | Promise<string | void>;
    /** The whole new order, as ids. Leave it out for a list that does not reorder. */
    onreorder?: (ids: string[]) => void;
    /** Search shows above this many items. Default 15. */
    searchFrom?: number;
    /** Can this row be deleted? When not, "Delete" is disabled and shows `removeBlockedReason`. */
    canRemove?: (item: T) => boolean;
    removeBlockedReason?: string;
    /** Awaited. Reject (or resolve `false`) and the dialog stays open with an error. */
    onremove?: (item: T) => Promise<boolean | void> | boolean | void;
    /** Does deleting this row need a confirmation? When not (empty and reversible), it goes at once with an Undo toast. Default: always. */
    needsConfirm?: (item: T) => boolean;
    /** Undo of a delete that skipped the dialog: put the item back. */
    onundo?: (item: T) => void;
    /** Bindable. Id of the row open in the panel. */
    editingId?: string;
    /** Before the name: a colour dot or an icon. */
    leading?: Snippet<[T]>;
    /** After the name: a discreet tag (hidden under 480px of list width). */
    tag?: Snippet<[T]>;
    /** Right of the name: a count, tabular. */
    meta?: Snippet<[T]>;
    /** The fields of a row: a side panel from 900px, a bottom sheet below. Without it rows have no Edit. */
    detail?: Snippet<[T]>;
    /** Extra content of the delete dialog (a destination to move dependents to). */
    deleteBody?: Snippet<[T]>;
    /** Text of the delete dialog under its title. Default: "This cannot be undone." */
    deleteText?: (item: T) => string;
    class?: string;
  }

  let {
    items,
    getId,
    label,
    getLabel,
    searchText,
    addLabel,
    onadd,
    onreorder,
    searchFrom = 15,
    canRemove,
    removeBlockedReason,
    onremove,
    needsConfirm,
    onundo,
    editingId = $bindable(),
    leading,
    tag,
    meta,
    detail,
    deleteBody,
    deleteText,
    class: className = '',
  }: Props = $props();

  const t = useMessages(editableList);
  const uid = $props.id();
  let root = $state<HTMLElement>();
  let query = $state('');
  let doomed = $state<T | undefined>();
  let removing = $state(false);
  let removeFailed = $state(false);

  const nameOf = (it: T) => (getLabel ? getLabel(it) : searchText ? searchText(it) : getId(it));
  const total = $derived(items.length);
  const searching = $derived(total > searchFrom && query.trim() !== '');
  const shown = $derived.by(() => {
    if (!searching) return items;
    const q = foldText(query.trim());
    return items.filter((it) => foldText((searchText ?? nameOf)(it)).includes(q));
  });
  const position = (it: T) => items.indexOf(it) + 1;
  const editing = $derived(editingId === undefined ? undefined : items.find((it) => getId(it) === editingId));

  // Below 900px the panel is a bottom sheet. Server and first render are the side panel (closed: nothing to mismatch).
  let narrow = $state(false);
  onMount(() => {
    const mq = matchMedia(mediaBelow('md'));
    const sync = () => (narrow = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });

  const nameButton = (id: string) =>
    root?.querySelector<HTMLElement>(`[data-dnd-item="${CSS.escape(id)}"] .ca-editable-list__name`);

  function openDetail(id: string) {
    nameButton(id)?.focus({ preventScroll: true });
    editingId = id;
  }
  function closeDetail() {
    editingId = undefined;
  }

  async function add(afterId?: string) {
    const id = await onadd?.(afterId);
    if (typeof id === 'string' && detail) {
      await tick();
      editingId = id;
    }
  }

  function reorder(m: SortableListReorder) {
    if (!onreorder) return;
    const ids = items.map(getId);
    ids.splice(m.from, 1);
    ids.splice(m.to, 0, m.id);
    onreorder(ids);
  }

  async function runRemove(it: T) {
    try {
      return (await onremove?.(it)) !== false;
    } catch {
      return false;
    }
  }
  function ask(it: T) {
    removeFailed = false;
    if (needsConfirm && !needsConfirm(it)) {
      void runRemove(it).then((ok) => {
        if (!ok) return;
        toast.show(t().editableList.deleted(nameOf(it)), {
          action: onundo ? { label: t().editableList.undo, onClick: () => onundo(it) } : undefined,
        });
      });
      return;
    }
    doomed = it;
  }
  async function confirmRemove() {
    if (!doomed) return;
    removing = true;
    const ok = await runRemove(doomed);
    removing = false;
    removeFailed = !ok;
    return ok;
  }

  // The first field of the panel takes focus once it is open (a dialog would pick its close button).
  const focusFirst = (node: HTMLElement) => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() =>
        node.querySelector<HTMLElement>('input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [role=combobox]')?.focus()
      );
    });
    return () => cancelAnimationFrame(frame);
  };
</script>

<div bind:this={root} class="ca-editable-list {className}">
  <div class="ca-editable-list__header">
    <h3 class="ca-editable-list__title" id="{uid}-title">{label}</h3>
    {#if total > searchFrom}
      <div class="ca-editable-list__search">
        <SearchField bind:value={query} debounce={0} label={t().editableList.search(label)} count={searching ? shown.length : undefined} size="sm" />
        {#if searching}
          <span class="ca-editable-list__count">{t().editableList.count(shown.length, total)}</span>
        {/if}
      </div>
    {/if}
    {#if onadd}
      <Button size="sm" onclick={() => add()}>
        {#snippet leading()}<Plus size={16} aria-hidden="true" />{/snippet}
        {addLabel ?? t().editableList.add}
      </Button>
    {/if}
  </div>

  {#if total === 0}
    <p class="ca-editable-list__empty">{t().editableList.empty}</p>
  {:else if shown.length === 0}
    <div class="ca-editable-list__empty">
      <p>{t().editableList.noMatches}</p>
      <Button variant="outlined" size="sm" onclick={() => (query = '')}>{t().editableList.clearSearch}</Button>
    </div>
  {:else}
    <div class="ca-editable-list__scroll" data-ca-editable-list-scroll>
      <SortableList
        items={shown}
        {getId}
        getLabel={nameOf}
        {label}
        variant="rows"
        reorderable={!!onreorder && total > 1}
        dragDisabled={searching}
        {total}
        {position}
        onreorder={reorder}
      >
        {#snippet item(it)}
          {@const id = getId(it)}
          <div class="ca-editable-list__row">
            {#if leading}<span class="ca-editable-list__leading">{@render leading(it)}</span>{/if}
            {#if detail}
              <button
                type="button"
                class="ca-x-bare-button ca-editable-list__name"
                title={nameOf(it)}
                onclick={() => openDetail(id)}
              >{nameOf(it)}</button>
            {:else}
              <span class="ca-editable-list__name" title={nameOf(it)}>{nameOf(it)}</span>
            {/if}
            {#if tag}<span class="ca-editable-list__tag">{@render tag(it)}</span>{/if}
            {#if meta}<span class="ca-editable-list__meta">{@render meta(it)}</span>{/if}
          </div>
        {/snippet}
        {#snippet menuItems(it)}
          {@const id = getId(it)}
          {#if detail}
            <DropdownMenuItem onclick={() => openDetail(id)}>{t().editableList.edit}</DropdownMenuItem>
          {/if}
          {#if onadd}
            <DropdownMenuItem onclick={() => add(id)}>{t().editableList.addBelow}</DropdownMenuItem>
          {/if}
          {#if onremove}
            {@const blocked = canRemove ? !canRemove(it) : false}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={blocked} onclick={() => ask(it)}>
              {t().editableList.delete}
              {#if blocked && removeBlockedReason}<span class="ca-editable-list__reason">{removeBlockedReason}</span>{/if}
            </DropdownMenuItem>
          {/if}
        {/snippet}
      </SortableList>
    </div>
  {/if}
</div>

{#if detail}
  {#snippet panel(it: T)}
    <div class="ca-editable-list__panel" {@attach focusFirst}>{@render detail(it)}</div>
  {/snippet}
  {#if narrow}
    <Sheet open={!!editing} title={editing ? t().editableList.editTitle(nameOf(editing)) : ''} onclose={closeDetail}>
      {#if editing}{@render panel(editing)}{/if}
    </Sheet>
  {:else}
    <Drawer open={!!editing} title={editing ? t().editableList.editTitle(nameOf(editing)) : ''} onOpenChange={(o) => !o && closeDetail()}>
      {#if editing}{@render panel(editing)}{/if}
    </Drawer>
  {/if}
{/if}

{#if onremove}
  <AlertDialog
    open={!!doomed}
    title={doomed ? t().editableList.deleteTitle(nameOf(doomed)) : ''}
    description={doomed ? (deleteText ? deleteText(doomed) : t().editableList.deleteBody) : ''}
    confirmLabel={t().editableList.delete}
    cancelLabel={t().editableList.cancel}
    destructive
    pending={removing}
    onconfirm={confirmRemove}
    oncancel={() => (doomed = undefined)}
  >
    {#if doomed}{@render deleteBody?.(doomed)}{/if}
    {#if removeFailed}<p class="ca-editable-list__error" role="alert">{t().editableList.failed}</p>{/if}
  </AlertDialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-editable-list { container-type: inline-size; container-name: ca-editable-list; min-width: 0; }

  .ca-editable-list__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ca-space-2);
    padding-block-end: var(--ca-space-2);
  }
  .ca-editable-list__title { margin: 0; margin-inline-end: auto; font-size: var(--ca-font-size-body1); font-weight: 600; color: var(--ca-text-primary); }
  .ca-editable-list__search { display: flex; align-items: center; gap: var(--ca-space-2); flex: 1 1 12rem; max-width: 20rem; }
  .ca-editable-list__count { flex: none; font-size: var(--ca-font-size-caption); font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }

  /* The list is its own scroll region: the header stays where it is, so Add is always in the window. */
  .ca-editable-list__scroll { max-height: var(--ca-editable-list-max-height, min(70dvh, 40rem)); overflow-y: auto; overscroll-behavior: contain; }

  .ca-editable-list__empty { margin: 0; padding-block: var(--ca-space-4); font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); display: grid; justify-items: start; gap: var(--ca-space-2); }
  .ca-editable-list__empty p { margin: 0; }

  /* leading · name (the one elastic column) · tag · meta. Nothing overlaps at any width: the name truncates. */
  .ca-editable-list__row { display: flex; align-items: center; gap: var(--ca-space-2); min-width: 0; }
  .ca-editable-list__leading { flex: none; display: inline-flex; align-items: center; }
  /* Wraps when it does not fit (200% text, WCAG 1.4.12 spacing: #1859); a one-line name keeps the touch-target row.
     The ring is drawn inside: the list's scroller clips anything outside the first and last rows. */
  .ca-editable-list__name {
    flex: 1 1 0;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: var(--ca-font-size-body2);
    line-height: var(--ca-line-height-snug);
    color: var(--ca-text-primary);
    border-radius: var(--ca-radius-sm);
    --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
  }
  button.ca-editable-list__name { display: flex; align-items: center; min-height: var(--ca-touch-target); }
  button.ca-editable-list__name:hover { text-decoration: underline; }
  .ca-editable-list__tag { flex: none; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .ca-editable-list__meta { flex: none; font-size: var(--ca-font-size-caption); font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); text-align: end; }
  @container ca-editable-list (max-width: 480px) {
    .ca-editable-list__tag { display: none; }
  }

  .ca-editable-list__reason { display: block; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .ca-editable-list__panel { display: grid; gap: var(--ca-space-3); }
  .ca-editable-list__error { margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-semantic-error); }
}
</style>
