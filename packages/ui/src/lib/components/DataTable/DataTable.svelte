<script lang="ts" generics="TData extends RowData">
  import { dataTable } from '../../i18n/groups/dataTable.js';
  import { table as tableGroup } from '../../i18n/groups/table.js';
  import { DEV } from 'esm-env';
  import { devWarn } from '../../utils/dev-warn.js';
  import { rowPropsFor } from './table-row-events.js';
  import { createSelection } from './table-selection.svelte.js';
  import DataTableBulkBar from './DataTableBulkBar.svelte';
  import Checkbox from '../Checkbox/Checkbox.svelte';
  import '../field-ring.css';
  import './data-table-selection.css';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { numberWriter } from '../../utils/format.js';
  import { tableMessages } from './table-messages.js';
  import { onMount, untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import {
    FlexRender,
    type ColumnDef,
    type SortingState,
    type PaginationState,
    type Updater,
    type RowData,
    type ColumnVisibilityState,
  } from '@tanstack/svelte-table';
  import { ChevronDown, GripVertical, Inbox, SearchX } from '@lucide/svelte';
  import { useDnd } from '../../primitives/dnd.svelte.js';
  import type { DndDropEvent } from '../../primitives/dnd.js';
  import DndLayer from '../DragAndDrop/DndLayer.svelte';
  import { caTableFeatures, createCaTable, type DataTableCellEdit, type DataTableReorderEvent, type DataTableRowAction } from './table-hook.svelte.js';
  import DataTableColumnResize from './DataTableColumnResize.svelte';
  import DataTableToolbar from './DataTableToolbar.svelte';
  import DataTablePagination from './DataTablePagination.svelte';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import DataTableActionSheet from './DataTableActionSheet.svelte';
  import { searchAndSort } from './table-simple.js';
  import { mediaBelow } from '../Layout/breakpoints.js';
  import DataTableCard from './DataTableCard.svelte';
  import DataTableRowActions from './DataTableRowActions.svelte';
  import CellEditor from './DataTableCellEdit.svelte';
  import { columnLabel, rowName } from './table-cards.js';
  import { readPersisted, writePersisted, type DataTableDensity } from './table-persist.js';
  import { windowRange } from './table-window.js';
  const t = useMessages(dataTable, tableGroup);
  const locale = useLocale(), number = numberWriter(locale);
  const tm = $derived(tableMessages(locale()));
  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> {
    columns:               ColumnDef<typeof caTableFeatures, TData>[];
    data:                  TData[];

    // ── Server mode (all optional; if omitted, state is managed internally) ──
    total?:                number;
    globalFilter?:         string;
    onGlobalFilterChange?: (v: string) => void;
    pagination?:           PaginationState;
    onPaginationChange?:   (v: Updater<PaginationState>) => void;
    sorting?:              SortingState;
    onSortingChange?:      (v: Updater<SortingState>) => void;

    // ── Common ───────────────────────────────────────────────────────────────
    /** Shown when truly empty (no active filter) */
    emptyState?:           Snippet;
    /** Filter chips: DataTableFacetedFilter components */
    children?:             Snippet;
    /** Clicks on a link, button, input or other control inside a cell never reach this. */
    onRowClick?:           (row: TData) => void;
    /** Called once each time the pointer enters a row (also on touch, before the tap): prefetch what the row opens. */
    onRowIntent?:          (row: TData) => void;
    /** Name of a row, such as `row.name`: of the clickable row, its actions menu and sheet, drag grip and selection checkbox. Without it the menu, grip and checkbox use the `mobile: 'title'` column, else the first cell with text. */
    rowLabel?:             (row: TData) => string;
    /** Keeps the header row in view while the body scrolls inside the table's region (default true). */
    stickyHeader?:         boolean;
    /** Pins the first column (after the drag grip) to the left while the table scrolls sideways. */
    pinFirstColumn?:       boolean;
    /** The actions of a row. `primary` ones are shortcuts (on row hover and keyboard focus; always on a card); every visible one is in a menu button that is always there. Adds an actions column pinned to the right whose cells never reach `onRowClick`. `confirm` asks in one dialog shared by the table. */
    rowActions?:           (row: TData) => DataTableRowAction[];
    /** Custom content of the actions column, before the menu. */
    rowActionsCell?:       Snippet<[row: TData]>;
    /** CSS length that bounds the table's scroll region, e.g. `max(24rem, 100dvh - 17rem)`. Without it the region grows with its rows, or fills a flex parent of fixed height. */
    maxHeight?:            string;
    /** Stable id of a row (default: its index). Needed for `onReorder` and for selection. */
    rowId?:                (row: TData) => string;
    /** The `rowId`s of the selected rows, bindable. An array (or `bulkActions`) adds a checkbox to every row and card; the header one selects the page. Needs `rowId`. A row that leaves `data` leaves the selection in simple mode; in controlled mode the ids are kept. */
    selected?:             string[];
    /** Actions on the selected rows, in a bar with their count and a clear button. */
    bulkActions?:          (ids: string[]) => DataTableRowAction[];
    /** Rows with the same key share a `<tbody>` with a collapsible header, in first-appearance order. */
    groupBy?:              (row: TData) => string;
    /** Custom group header content. */
    groupLabel?:           Snippet<[{ group: string; count: number }]>;
    /** Shows a drag grip on every row and reports the move; apply it to `data` yourself. */
    onReorder?:            (e: DataTableReorderEvent) => void;
    /** Renders only the rows in view, with every row's place kept by spacers: thousands of rows stay fast. Rows must keep one height (cells do not wrap). Simple mode drops the pages and scrolls all rows; controlled mode keeps paging the server's pages. Ignored with `groupBy`, `onReorder` and on phone cards. The region is bounded (`maxHeight`, default `min(32rem, 70dvh)`). */
    virtualize?:           boolean;
    /** Columns with `meta.editable` become editable in place: a button on the cell (Enter, Space or click) turns it into an input; Enter or leaving the field saves, Escape cancels. Called with the new value; `DataTable` never changes `data`, so apply it. Return a string (or resolve one) to refuse it with that message: the field stays open. Rows of phone cards are read-only. */
    onCellEdit?:           (e: DataTableCellEdit<TData>) => void | string | Promise<void | string>;
    /** Rows per page in simple mode (default 10). */
    pageSize?:             number;
    /** Choices of the rows-per-page select (default 10, 20, 50, 100); the current size is added when missing. */
    pageSizes?:            number[];
    searchPlaceholder?:    string;
    /** The query behind `data` (a TanStack Query result, or the same three flags): the table takes `loading` and `refreshing` from it. */
    query?:                { isPending: boolean; isFetching: boolean; isPlaceholderData?: boolean };
    /** The rows asked for are not here yet: skeleton rows, or with old rows still on screen (another page or sort) a progress line and `aria-busy`. */
    loading?:              boolean;
    /** The rows on screen are being fetched again (focus, interval, invalidation): a thin line after 400 ms, nothing else changes. */
    refreshing?:           boolean;
    /** @deprecated Use `query`, or `loading` and `refreshing`. With rows on screen it means `refreshing`. */
    isLoading?:            boolean;
    isExporting?:          boolean;
    onExport?:             () => void;
    hasActiveFilters?:     boolean;
    /** Makes the clear button of the empty state a "Clear filters" that also runs this (reset your facets here); it clears the search itself. Without it the button only clears the search. */
    onClearFilters?:       () => void;
    /** Row height: `compact` for dense work. With `density` (or `persistKey`) the toolbar gets a toggle; bind it to follow the user's choice. */
    density?:              DataTableDensity;
    /** Remembers the density and the hidden columns of this table in `localStorage` under this key (unique per table). Without it nothing is stored; blocked storage is ignored. */
    persistKey?:           string;
    /** Below `md` a row is a card showing every column (see `meta.mobile`); `'table'` keeps the scrolling table. Default `'cards'`. */
    mobileLayout?:         'cards' | 'table';
    /** Metas shown on a card before the rest go into its "more" disclosure (default 3). */
    cardMetaLimit?:        number;
    /** Attributes of each row and card (`data-*`, `draggable`, handlers). The table's own win; `class` joins and both handlers run. */
    rowAttributes?:        (row: TData) => HTMLAttributes<HTMLElement>;
    class?:                string;

    // ── i18n ─────────────────────────────────────────────────────────────────
    labels?: {
      noResults?:    string;
      noResultsSub?: string;
      clearSearch?:  string;
      noRecords?:    string;
      noRecordsSub?: string;
      clearFilters?: string;
      actions?:      string;
    };
  }

  let {
    columns,
    data,
    total,
    globalFilter,
    onGlobalFilterChange,
    pagination,
    onPaginationChange,
    sorting,
    onSortingChange,
    emptyState,
    children,
    onRowClick,
    onRowIntent,
    rowLabel,
    stickyHeader = true,
    pinFirstColumn = false,
    rowActions,
    rowActionsCell,
    maxHeight,
    rowId,
    selected = $bindable(),
    bulkActions,
    groupBy,
    groupLabel,
    onReorder,
    virtualize = false,
    onCellEdit,
    pageSize = 10,
    pageSizes,
    searchPlaceholder,
    query,
    loading,
    refreshing,
    isLoading,
    isExporting,
    onExport,
    hasActiveFilters,
    onClearFilters,
    density = $bindable(),
    persistKey,
    mobileLayout = 'cards',
    cardMetaLimit,
    rowAttributes,
    class: className = '',
    labels,
    ...rest
  }: Props = $props();

  // ── Simple vs server mode ─────────────────────────────────────────────────
  // Simple mode: none of the controlled props were passed in.
  const isSimple = $derived(globalFilter === undefined);

  // Internal state for simple mode
  let _filter     = $state('');
  // svelte-ignore state_referenced_locally
  let _pagination = $state<PaginationState>({ pageIndex: 0, pageSize });
  let _sorting    = $state<SortingState>([]);

  // Resolved values: use internal or external
  const resolvedFilter     = $derived(isSimple ? _filter     : (globalFilter ?? ''));
  const resolvedPagination = $derived(isSimple ? _pagination : (pagination ?? { pageIndex: 0, pageSize: 10 }));
  const resolvedSorting    = $derived(isSimple ? _sorting    : (sorting ?? []));

  // In simple mode, filter + sort + paginate data locally
  const resolvedData = $derived(isSimple ? searchAndSort(data, resolvedFilter, resolvedSorting, rowId) : data);

  const resolvedTotal = $derived(isSimple ? resolvedData.length : (total ?? data.length));

  // ── Callbacks ─────────────────────────────────────────────────────────────
  function handleFilterChange(v: string) {
    if (scrollEl) scrollEl.scrollTop = 0;
    if (isSimple) { _filter = v; _pagination = { ..._pagination, pageIndex: 0 }; }
    else onGlobalFilterChange?.(v);
  }

  function handlePaginationChange(v: Updater<PaginationState>) {
    if (isSimple) _pagination = typeof v === 'function' ? v(_pagination) : v;
    else onPaginationChange?.(v);
  }

  function handleSortingChange(v: Updater<SortingState>) {
    if (scrollEl) scrollEl.scrollTop = 0;
    if (isSimple) _sorting = typeof v === 'function' ? v(_sorting) : v;
    else onSortingChange?.(v);
  }

  // ── Column visibility, density and what is remembered ─────────────────────
  let _visibility = $state<ColumnVisibilityState>({});
  function handleVisibilityChange(v: Updater<ColumnVisibilityState>) {
    _visibility = typeof v === 'function' ? v(_visibility) : v;
    if (persistKey) writePersisted(persistKey, { columns: _visibility });
  }
  function setDensity(next: DataTableDensity) {
    density = next;
    if (persistKey) writePersisted(persistKey, { density: next });
  }
  const densityEnabled = $derived(density !== undefined || !!persistKey);
  // Restored after mount: the server and the first client render never read storage (no hydration mismatch).
  onMount(() => {
    if (!persistKey) return;
    const saved = readPersisted(persistKey);
    if (saved.density) density = saved.density;
    if (saved.columns) _visibility = saved.columns;
  });

  // Below `md` a row is a card. Measured after mount, so the server HTML is the table.
  let narrow = $state(false);
  onMount(() => {
    const mq = matchMedia(mediaBelow('md'));
    narrow = mq.matches;
    const on = (e: MediaQueryListEvent) => (narrow = e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  const cards = $derived(narrow && mobileLayout === 'cards');
  const windowed = $derived(virtualize && !cards && !groupBy && !onReorder);

  // Page slice for simple mode
  const resolvedPageData = $derived(
    isSimple && windowed ? resolvedData
    : isSimple
      ? resolvedData.slice(
          resolvedPagination.pageIndex * resolvedPagination.pageSize,
          (resolvedPagination.pageIndex + 1) * resolvedPagination.pageSize
        )
      : data
  );

  // ── Table instance ────────────────────────────────────────────────────────
  const table = createCaTable({
    get columns()            { return columns; },
    get data()               { return resolvedPageData; },
    getRowId: (row: TData, index: number) => (rowId ? rowId(row) : String(index)),
    get manualFiltering()  { return !isSimple; },
    get manualPagination() { return !isSimple; },
    get manualSorting()    { return !isSimple; },
    get rowCount()           { return resolvedTotal; },
    // DataTable owns pagination state and slices `data` per page itself: the
    // table must not treat each page change as a data change and reset to page 0.
    autoResetPageIndex: false,
    state: {
      get globalFilter()   { return resolvedFilter; },
      get pagination()     { return resolvedPagination; },
      get sorting()        { return resolvedSorting; },
      get columnVisibility() { return _visibility; },
    },
    onGlobalFilterChange: (v) =>
      handleFilterChange(typeof v === 'function' ? v(resolvedFilter) : v),
    onPaginationChange:   handlePaginationChange,
    onSortingChange:      handleSortingChange,
    onColumnVisibilityChange: handleVisibilityChange,
  });

  const rows         = $derived(table.getRowModel().rows);

  // ── Loading and refreshing ────────────────────────────────────────────────
  // Rows on screen are never dimmed: a background fetch only draws the line.
  const waiting = $derived(!!(loading ?? query?.isPending ?? isLoading));
  const pending = $derived(waiting && rows.length === 0);
  /** Old rows standing in for the page or sort that was asked for. */
  const stale = $derived(rows.length > 0 && !!(loading || query?.isPlaceholderData));
  const working = $derived(rows.length > 0 && (stale || !!(refreshing ?? query?.isFetching ?? isLoading)));
  const busy = $derived(pending || stale ? 'true' : undefined);

  if (DEV) {
    // The same rows in another order for the same sort, page and search: the server's ORDER BY has ties.
    let asked = '';
    let seen: { data: TData[]; ids: string[] | null } | undefined;
    $effect(() => {
      const list = data;
      if (isSimple || !rowId) return;
      const key = JSON.stringify([resolvedSorting, resolvedPagination, resolvedFilter]);
      if (key !== asked) {
        asked = key;
        // These rows may still be the old answer: compare from the next ones.
        seen = { data: list, ids: null };
        return;
      }
      if (seen?.data === list || stale) return;
      const ids = list.map(rowId);
      const before = seen?.ids;
      if (before && before.length === ids.length && before.some((id, i) => id !== ids[i])) {
        const now = new Set(ids);
        if (before.every((id) => now.has(id)))
          devWarn('datatable-order', `DataTable: the same ${ids.length} rows came back in a new order. Add a unique last key to the ORDER BY (for example id).`);
      }
      seen = { data: list, ids };
    });
  }

  // ── Selection ─────────────────────────────────────────────────────────────
  const selectable = $derived(!!rowId && (selected !== undefined || !!bulkActions));
  if (untrack(() => !rowId && (selected !== undefined || !!bulkActions))) {
    devWarn('datatable-selection', 'DataTable: `selected` and `bulkActions` need `rowId`.');
  }
  const selection = createSelection({
    enabled: () => selectable,
    ids: () => selected ?? [],
    set: (ids) => (selected = ids),
    page: () => rows.map((r) => r.id),
    all: () => (isSimple && !waiting ? data.map((r) => rowId!(r)) : null),
    message: (n) => t().dataTable.selected(n, number(n)),
  });
  const isEmpty      = $derived(rows.length === 0);
  const isFiltered   = $derived(!!(resolvedFilter || hasActiveFilters));
  const headerGroups = $derived(table.getHeaderGroups());

  // ── Row groups ────────────────────────────────────────────────────────────
  // A `<tbody>` per group, in first-appearance order. Without `groupBy` there is one unnamed body.
  type Row_ = (typeof rows)[number];
  const sections = $derived.by(() => {
    if (!groupBy) return [{ key: undefined as string | undefined, rows: (windowed ? rows.slice(win.start, win.end) : rows) as Row_[] }];
    const map = new Map<string, Row_[]>();
    for (const row of rows) {
      const k = groupBy(row.original);
      const list = map.get(k);
      if (list) list.push(row);
      else map.set(k, [row]);
    }
    return Array.from(map, ([key, list]) => ({ key: key as string | undefined, rows: list }));
  });
  let collapsed = $state<Record<string, boolean>>({});
  /** Width of the actions column when the table has a fixed layout (resizable columns), before its shortcuts. */
  const ACTIONS_W = 96;
  const hasActionsCol = $derived(!!rowActions || !!rowActionsCell);
  /** A row's actions without the `hidden` ones. */
  const actionsOf = (row: TData) => (rowActions?.(row) ?? []).filter((a) => !a.hidden);
  const actionsW = $derived(
    ACTIONS_W + 48 * Math.max(0, ...rows.map((r) => actionsOf(r.original).filter((a) => a.primary).length))
  );
  const colCount = $derived(table.getVisibleLeafColumns().length + (onReorder ? 1 : 0) + (selectable ? 1 : 0) + (hasActionsCol ? 1 : 0));
  // A fixed layout is exactly as wide as its columns; `width: 100%` would stretch them past their size.
  const tableWidth = $derived(
    table.getVisibleLeafColumns().reduce((sum, c) => sum + c.getSize(), 0) + (onReorder ? 44 : 0) + (selectable ? 44 : 0) + (hasActionsCol ? actionsW : 0)
  );
  const resizable = $derived(table.getAllLeafColumns().some((c) => c.columnDef.meta?.resizable));

  // ── Windowing (`virtualize`) ──────────────────────────────────────────────
  // Rows have one height, measured from two rendered rows (an estimate before the first measure). The rows
  // outside the window are two spacer rows, so the scroll height and the sticky header stay exact.
  const OVERSCAN = 8;
  let scrollEl = $state<HTMLElement | null>(null);
  let scrollTop = $state(0);
  let viewport = $state(0);
  let headH = $state(0);
  let measuredRow = $state(0);
  const rowH = $derived(measuredRow || (density === 'compact' ? 33 : 41));
  const win = $derived(
    windowed
      ? windowRange({ scrollTop: Math.max(0, scrollTop - headH), viewport, rowHeight: rowH, count: rows.length, overscan: OVERSCAN })
      : { start: 0, end: rows.length }
  );
  $effect(() => {
    if (!windowed || !scrollEl) return;
    // Measured again when the window moves, and when density or the table's width could have changed a row.
    win; density; tableWidth;
    // Two neighbours that both have a row above and below (collapsed borders make the edge rows shorter).
    const trs = scrollEl.querySelectorAll('tbody tr[data-row]');
    const [a, b] = trs.length > 2 ? [trs[1], trs[2]] : [trs[0], trs[1]];
    if (!a) return;
    const h = b ? b.getBoundingClientRect().top - a.getBoundingClientRect().top : a.getBoundingClientRect().height;
    if (h > 0 && Math.abs(h - untrack(() => measuredRow)) > 0.05) measuredRow = h;
  });

  // ── Row reorder ───────────────────────────────────────────────────────────
  const dnd = useDnd();
  const nameOf = (row: Row_) => rowLabel?.(row.original) || rowName(row.getVisibleCells()) || row.id;
  const labelOf = (id: string) => {
    const row = rows.find((r) => r.id === id);
    return row ? nameOf(row) : id;
  };
  function drop(e: DndDropEvent) {
    onReorder?.({
      id: e.id,
      from: { group: groupBy ? e.from.container : undefined, index: e.from.index },
      to: { group: groupBy ? e.to.container : undefined, index: e.to.index },
    });
  }

  // ── Row actions: one confirmation dialog and one action sheet per table ───
  let confirming = $state<DataTableRowAction | null>(null);
  let confirmOpen = $state(false);
  function runAction(action: DataTableRowAction) {
    if (!action.confirm) {
      action.onSelect();
      return;
    }
    confirming = action;
    confirmOpen = true;
  }
  const actionsLabelOf = (row: { id: string }) => t().dataTable.actionsFor(labelOf(row.id));

  // The sheet a long press on a card opens: the same actions, as full-width buttons.
  let sheet = $state<{ id: string; actions: DataTableRowAction[] } | null>(null);
  let sheetOpen = $state(false);
  function openSheet(row: { id: string; original: TData }) {
    const actions = actionsOf(row.original);
    if (!actions.length || sheetOpen) return;
    sheet = { id: row.id, actions };
    sheetOpen = true;
  }

  // Cards have no header row to sort by: a select takes its place.
  const sortable = $derived(table.getVisibleLeafColumns().filter((c) => c.getCanSort()));
  const sortValue = $derived(
    resolvedSorting[0] ? `${resolvedSorting[0].id}:${resolvedSorting[0].desc ? 'desc' : 'asc'}` : ''
  );
  function sortBy(value: string) {
    const at = value.lastIndexOf(':');
    handleSortingChange(at < 0 ? [] : [{ id: value.slice(0, at), desc: value.slice(at + 1) === 'desc' }]);
  }

  const rowProps = rowPropsFor<TData>(() => ({ onRowClick, onRowIntent, rowLabel, selected: selection.has, rowAttributes }));

  // No rows yet: placeholder rows as tall as real ones (one page of them) instead of a flash of "no results".
  const skeletonRows  = $derived(Array.from({ length: resolvedPagination.pageSize }, (_, i) => i));
  const skeletonCells = $derived(Array.from({ length: colCount }, (_, i) => i));
</script>

{#snippet noResults()}
  <div class="ca-datatable__no-results-inner">
    <div class="ca-datatable__no-results-icon">
      {#if isFiltered}
        <SearchX size={20} stroke-width={1.5} />
      {:else}
        <Inbox size={20} stroke-width={1.5} />
      {/if}
    </div>
    <p class="ca-datatable__no-results-title">
      {#if isFiltered}
        {labels?.noResults ?? t().dataTable.noResults}
      {:else}
        {labels?.noRecords ?? t().dataTable.noRecords}
      {/if}
    </p>
    <p class="ca-datatable__no-results-sub">
      {#if isFiltered}
        {labels?.noResultsSub ?? t().dataTable.noResultsSub}
      {:else}
        {labels?.noRecordsSub ?? t().dataTable.noRecordsSub}
      {/if}
    </p>
    {#if onClearFilters && isFiltered}
      <button
        class="ca-datatable__clear"
        onclick={() => { handleFilterChange(''); onClearFilters(); }}
        type="button"
      >{labels?.clearFilters ?? t().dataTable.clearFilters}</button>
    {:else if resolvedFilter}
      <button
        class="ca-datatable__clear"
        onclick={() => handleFilterChange('')}
        type="button"
      >{labels?.clearSearch ?? t().dataTable.clearSearch}</button>
    {/if}
  </div>
{/snippet}

{#snippet selectPage(label?: string)}
  <Checkbox
    class="ca-x-select-all"
    checked={selection.full}
    indeterminate={selection.partial}
    disabled={isEmpty}
    onchange={selection.togglePage}
    {label}
    aria-label={t().dataTable.selectPage}
  />
{/snippet}

{#snippet selectRow(row: Row_)}
  <Checkbox checked={selection.has(row.id)} onchange={(on) => selection.toggle(row.id, on)} aria-label={t().dataTable.selectRow(nameOf(row))} />
{/snippet}

{#snippet spacer(count: number)}
  <tr class="ca-datatable__spacer" aria-hidden="true" style:--ca-datatable-spacer="{count * rowH}px"><td colspan={colCount}></td></tr>
{/snippet}

{#snippet groupButton(group: string, count: number, open: boolean)}
  <button
    type="button"
    class="ca-datatable__group-toggle"
    aria-expanded={open}
    onclick={() => (collapsed = { ...collapsed, [group]: open })}
  >
    <ChevronDown size={14} aria-hidden="true" class="ca-datatable__group-chevron" />
    {#if groupLabel}
      {@render groupLabel({ group, count })}
    {:else}
      <span>{group}</span>
      <span class="ca-datatable__group-count">{number(count)}</span>
    {/if}
  </button>
{/snippet}

<div {...rest} class="ca-datatable {className}">
  <DataTableToolbar
    {table}
    total={resolvedTotal}
    globalFilter={resolvedFilter}
    onGlobalFilterChange={handleFilterChange}
    {searchPlaceholder}
    isLoading={pending}
    {isExporting}
    showDensity={densityEnabled && !cards}
    density={density ?? 'default'}
    onDensityChange={setDensity}
    {onExport}
  >
    {@render children?.()}
  </DataTableToolbar>

  {#if isEmpty && !isFiltered && emptyState && !pending}
    <!-- Virgin empty: surface panel, no header row -->
    <div class="ca-datatable__empty-panel">
      {@render emptyState()}
    </div>
  {:else}
    <div class="ca-datatable__glass">
      {#if working}<div class="ca-datatable__busy" aria-hidden="true"></div>{/if}
      {#if cards}
        <div class="ca-datatable__cards" aria-busy={busy}>
          {#if sortable.length}
            <label class="ca-datatable__sort">
              <span>{t().dataTable.sortBy}</span>
              <select data-ca-field-ring aria-label={t().dataTable.sortBy} value={sortValue} onchange={(e) => sortBy(e.currentTarget.value)}>
                <option value="">{t().dataTable.sortDefault}</option>
                {#each sortable as c (c.id)}
                  <option value="{c.id}:asc">{t().dataTable.sortAscending(columnLabel(c))}</option>
                  <option value="{c.id}:desc">{t().dataTable.sortDescending(columnLabel(c))}</option>
                {/each}
              </select>
            </label>
          {/if}
          {#if selectable && !isEmpty}
            <div class="ca-datatable__select-page">{@render selectPage(t().dataTable.selectPage)}</div>
          {/if}
          {#if pending}
            <ul class="ca-datatable__card-list" aria-hidden="true">
              {#each skeletonRows as n (n)}
                <li class="ca-datatable__card-skeleton"><span class="ca-datatable__skeleton">&nbsp;</span></li>
              {/each}
            </ul>
          {:else if isEmpty}
            {@render noResults()}
          {:else}
            {#each sections as section (section.key ?? '')}
              {@const group = section.key}
              {@const open = group === undefined || !collapsed[group]}
              {#if group !== undefined}
                <div class="ca-datatable__group-bar">{@render groupButton(group, section.rows.length, open)}</div>
              {/if}
              {#if open}
                <ul class="ca-datatable__card-list">
                  {#each section.rows as row (row.id)}
                    <DataTableCard
                      {row}
                      metaLimit={cardMetaLimit}
                      rowProps={rowProps(row)}
                      actions={actionsOf(row.original)}
                      actionsLabel={actionsLabelOf(row)}
                      onrun={runAction}
                      onsheet={() => openSheet(row)}
                      select={selectable ? selectRow : undefined}
                    />
                  {/each}
                </ul>
              {/if}
            {/each}
          {/if}
        </div>
      {:else}
      <!-- Focusable only while it overflows (scrollFocusable); the server HTML has the tab stop. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="ca-datatable__scroll"
        role="region"
        aria-label={t().table.scrollRegion}
        tabindex="0"
        aria-busy={busy}
        style:--ca-datatable-max-h={maxHeight ?? (windowed ? 'min(32rem, 70dvh)' : undefined)}
        bind:this={scrollEl}
        bind:clientHeight={viewport}
        onscroll={windowed ? (e) => (scrollTop = e.currentTarget.scrollTop) : undefined}
        {@attach scrollFocusable()}
      >
        {#if onReorder}<DndLayer {dnd} />{/if}
        <table
          class={['ca-datatable__table', {
            'ca-datatable__table--fixed': resizable, 'ca-datatable__table--sticky': stickyHeader,
            'ca-datatable__table--pinned': pinFirstColumn, 'ca-datatable__table--grip': !!onReorder,
            'ca-datatable__table--compact': density === 'compact',
            'ca-datatable__table--select': selectable,
          }]}
          style:--ca-datatable-w={resizable ? `${tableWidth}px` : undefined}
          aria-rowcount={windowed && !isEmpty ? rows.length + headerGroups.length : undefined}
        >
          {#if resizable}
            <colgroup>
              {#if onReorder}<col class="ca-datatable__grip-col" />{/if}
              {#if selectable}<col class="ca-datatable__grip-col" />{/if}
              {#each table.getVisibleLeafColumns() as column (column.id)}
                <col style:--ca-col-w="{column.getSize()}px" />
              {/each}
              {#if hasActionsCol}<col style:--ca-col-w="{actionsW}px" />{/if}
            </colgroup>
          {/if}
          <thead class="ca-datatable__thead" bind:clientHeight={headH}>
            {#each headerGroups as hg, hgi (hg.id)}
              <tr aria-rowindex={windowed && !isEmpty ? hgi + 1 : undefined}>
                {#if onReorder}<th class="ca-datatable__grip-cell" scope="col"><span class="ca-sr-only">{tm.reorder}</span></th>{/if}
                {#if selectable}<th class="ca-datatable__select-cell" scope="col">{@render selectPage()}</th>{/if}
                {#each hg.headers as header, hi (header.id)}
                  <th
                    scope="col"
                    class={[header.column.columnDef.meta?.class, {
                      'ca-datatable__th--resizable': header.column.columnDef.meta?.resizable,
                      'ca-datatable__pin-start': pinFirstColumn && hi === 0,
                    }]}
                    aria-sort={header.column.getIsSorted() === 'asc'
                      ? 'ascending'
                      : header.column.getIsSorted() === 'desc'
                        ? 'descending'
                        : undefined}
                  >
                    {#if !header.isPlaceholder}
                      <FlexRender {header} />
                    {/if}
                    {#if header.column.columnDef.meta?.resizable}
                      <DataTableColumnResize
                        column={header.column}
                        label={tm.resize(String(header.column.columnDef.meta?.label ?? header.column.id))}
                      />
                    {/if}
                  </th>
                {/each}
                {#if hasActionsCol}
                  <th class="ca-datatable__pin-end" scope="col"><span class="ca-sr-only">{labels?.actions ?? t().dataTable.actions}</span></th>
                {/if}
              </tr>
            {/each}
          </thead>
          {#if pending}
            <tbody class="ca-datatable__tbody" aria-hidden="true">
              {#each skeletonRows as n (n)}
                <tr>
                  {#each skeletonCells as c (c)}
                    <td><span class="ca-datatable__skeleton">&nbsp;</span></td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          {:else if isEmpty}
            <tbody class="ca-datatable__tbody">
              <tr>
                <td class="ca-datatable__no-results" colspan={colCount}>
                  {@render noResults()}
                </td>
              </tr>
            </tbody>
          {:else}
            {#each sections as section (section.key ?? '')}
              {@const group = section.key}
              {@const open = group === undefined || !collapsed[group]}
              <tbody
                class="ca-datatable__tbody"
                data-group={group}
                {@attach onReorder ? dnd.sortable(() => ({
                  id: group ?? '',
                  group: 'rows',
                  label: group ?? '',
                  getItems: () => section.rows.map((r) => r.id),
                  getLabel: labelOf,
                  handle: '.ca-datatable__grip',
                  onDrop: drop,
                })) : undefined}
              >
                {#if group !== undefined}
                  <tr class="ca-datatable__group-row">
                    <th scope="rowgroup" colspan={colCount} class="ca-datatable__group">
                      {@render groupButton(group, section.rows.length, open)}
                    </th>
                  </tr>
                {/if}
                {#if open}
                  {#if windowed && win.start > 0}{@render spacer(win.start)}{/if}
                  {#each section.rows as row, ri (row.id)}
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                    <tr {...rowProps(row)} data-row data-dnd-item={onReorder ? row.id : undefined} aria-rowindex={windowed ? headerGroups.length + win.start + ri + 1 : undefined}>
                      {#if onReorder}
                        <td class="ca-datatable__grip-cell">
                          <button
                            type="button"
                            class="ca-datatable__grip"
                            aria-label={tm.move(labelOf(row.id))}
                            aria-describedby={dnd.instructionsId}
                          >
                            <GripVertical size={16} aria-hidden="true" />
                          </button>
                        </td>
                      {/if}
                      {#if selectable}
                        <td class="ca-datatable__select-cell" data-no-row-click>{@render selectRow(row)}</td>
                      {/if}
                      {#each row.getVisibleCells() as cell, ci (cell.id)}
                        {@const editType = onCellEdit ? cell.column.columnDef.meta?.editable : undefined}
                        <td class={[cell.column.columnDef.meta?.class, { 'ca-datatable__pin-start': pinFirstColumn && ci === 0 }]}>
                          {#if editType}
                            <CellEditor
                              label={columnLabel(cell.column)}
                              type={editType}
                              value={String(cell.getValue() ?? '')}
                              onsave={(value) => onCellEdit?.({ row: row.original, rowId: row.id, column: cell.column.id, value, previous: cell.getValue() })}
                            ><FlexRender {cell} /></CellEditor>
                          {:else}
                            <FlexRender {cell} />
                          {/if}
                        </td>
                      {/each}
                      {#if hasActionsCol}
                        {@const acts = actionsOf(row.original)}
                        <td class="ca-datatable__pin-end" data-no-row-click>
                          {@render rowActionsCell?.(row.original)}
                          {#if acts.length}<DataTableRowActions actions={acts} label={actionsLabelOf(row)} onrun={runAction} />{/if}
                        </td>
                      {/if}
                    </tr>
                  {/each}
                  {#if windowed && win.end < rows.length}{@render spacer(rows.length - win.end)}{/if}
                {/if}
              </tbody>
            {/each}
          {/if}
        </table>
      </div>
      {/if}
    </div>
  {/if}

  {#if selectable && selection.ids.length}
    <DataTableBulkBar
      label={t().dataTable.selected(selection.ids.length, number(selection.ids.length))}
      clearLabel={t().dataTable.clearSelection}
      actions={(bulkActions?.(selection.ids) ?? []).filter((a) => !a.hidden)}
      onrun={runAction}
      onclear={selection.clear}
    />
  {/if}

  {#if !(windowed && isSimple)}
    <DataTablePagination {table} total={resolvedTotal} {pageSizes} />
  {/if}

  {#if confirming}
    <AlertDialog
      bind:open={confirmOpen}
      title={confirming.confirm?.title ?? confirming.label}
      description={confirming.confirm?.description}
      confirmLabel={confirming.confirm?.confirmLabel}
      destructive={confirming.destructive}
      onconfirm={() => confirming?.onSelect()}
    />
  {/if}
  {#if cards && sheet}
    <DataTableActionSheet bind:open={sheetOpen} title={labelOf(sheet.id)} actions={sheet.actions} onrun={runAction} />
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-3);
      min-height: 0;
      min-width: 0;
      flex: 1;
    }

    /* ── Surface container ────────────────────────────────────────────────── */
    .ca-datatable__glass {
      position: relative;
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      min-width: 0;
      overflow: hidden;
      border-radius: var(--ca-radius-lg);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-raised);
    }

    /* The one scroller of the table: the sticky header and pinned columns stick to it. It grows with
       its rows (no inner scroll) until `maxHeight`, or the height of a parent that fixes it. */
    .ca-datatable__scroll {
      flex: 1;
      min-height: 0;
      min-width: 0;
      width: 100%;
      overflow: auto;
      max-height: var(--ca-datatable-max-h, none);
      overscroll-behavior-x: contain;
    }
    /* The base focus ring, drawn inside: the region is as wide as its card. */
    .ca-datatable__scroll { --ca-focus-offset: calc(-1 * var(--ca-focus-ring-offset)); }

    /* ── Loading: a thin bar over the rows on screen, placeholder rows when there are none ── */
    .ca-datatable__busy {
      position: absolute;
      inset: 0 0 auto 0;
      z-index: 4;
      height: var(--ca-space-0-5);
      overflow: hidden;
      background: var(--ca-action-hover);
      pointer-events: none;
      /* A fetch that answers at once draws nothing. */
      animation: ca-x-datatable-late var(--ca-datatable-busy-delay, 400ms) step-end;
    }
    @keyframes ca-x-datatable-late {
      from { visibility: hidden; }
    }
    .ca-datatable__busy::after {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--ca-brand-main);
      transform: translateX(-100%);
      animation: ca-shimmer var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }
    .ca-datatable__skeleton {
      display: block;
      width: 60%;
      border-radius: var(--ca-radius-sm);
      background: var(--ca-action-hover);
      color: transparent;
      user-select: none;
      animation: ca-skeleton-pulse var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-datatable__busy::after { animation: none; transform: none; opacity: 0.5; }
      .ca-datatable__skeleton { animation: none; }
    }
    @media (forced-colors: active) {
      .ca-datatable__busy { background: CanvasText; }
      .ca-datatable__skeleton { background: GrayText; }
    }

    /* ── Table ────────────────────────────────────────────────────────────── */
    .ca-datatable__table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--ca-font-size-body2);
    }

    .ca-datatable__thead tr {
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    .ca-datatable__thead th {
      height: var(--ca-control-height);
      padding: 0 var(--ca-space-3);
      text-align: left;
      vertical-align: middle;
      white-space: nowrap;
    }

    .ca-datatable__tbody tr {
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-datatable__tbody tr:last-child { border-bottom: none; }
    .ca-datatable__tbody + .ca-datatable__tbody { border-top: var(--ca-border-width) solid var(--ca-outline-subtle); }

    /* Fixed layout once a column is resizable: widths come from <colgroup>. */
    .ca-datatable__table--fixed { table-layout: fixed; width: var(--ca-datatable-w); }
    .ca-datatable__table--fixed td { overflow: hidden; text-overflow: ellipsis; }
    .ca-datatable__thead th { position: relative; }
    .ca-datatable__grip-col { width: var(--ca-touch-target); }
    .ca-datatable__table--fixed col:not(.ca-datatable__grip-col) { width: var(--ca-col-w); }

    .ca-datatable__tbody tr:hover { background: var(--ca-action-hover); }

    /* Stand-ins for the rows outside the window (`virtualize`): no line, no hover. */
    .ca-datatable__tbody tr.ca-datatable__spacer,
    .ca-datatable__tbody tr.ca-datatable__spacer:hover { height: var(--ca-datatable-spacer); border: 0; background: none; }
    .ca-datatable__tbody .ca-datatable__spacer td { padding: 0; height: inherit; }

    .ca-datatable__row--clickable { cursor: pointer; }

    /* ── Sticky header, pinned columns ────────────────────────────────────── */
    /* Every sticky cell is opaque and keeps its hairline as an inset shadow: collapsed borders
       scroll away with the row, shadows stay on the cell. */
    .ca-datatable__table--sticky .ca-datatable__thead th {
      position: sticky;
      top: 0;
      z-index: 2;
      background: var(--ca-surface-raised);
      box-shadow: inset 0 calc(-1 * var(--ca-border-width)) 0 var(--ca-outline-subtle);
    }
    .ca-datatable__pin-end { width: var(--ca-touch-target); text-align: end; }
    .ca-datatable__table--pinned .ca-datatable__grip-cell,
    .ca-datatable__table--pinned .ca-datatable__pin-start,
    .ca-datatable__pin-end {
      position: sticky;
      z-index: 1;
    }
    .ca-datatable__table--pinned .ca-datatable__grip-cell { inset-inline-start: 0; }
    .ca-datatable__table--pinned .ca-datatable__pin-start { inset-inline-start: var(--ca-datatable-grip-w, 0); }
    .ca-datatable__pin-end { inset-inline-end: 0; }
    .ca-datatable__table--grip { --ca-datatable-grip-w: var(--ca-touch-target); }
    /* Body cells paint the surface plus the row's hover tint as two layers: opaque, yet tinted. */
    .ca-datatable__tbody :is(.ca-datatable__pin-start, .ca-datatable__pin-end, .ca-datatable__grip-cell) {
      background: var(--ca-surface-raised);
    }
    .ca-datatable__tbody tr:hover :is(.ca-datatable__pin-start, .ca-datatable__pin-end, .ca-datatable__grip-cell) {
      background: linear-gradient(var(--ca-action-hover), var(--ca-action-hover)), var(--ca-surface-raised);
    }
    .ca-datatable__table--pinned .ca-datatable__thead :is(.ca-datatable__pin-start, .ca-datatable__grip-cell),
    .ca-datatable__thead th.ca-datatable__pin-end { z-index: 3; background: var(--ca-surface-raised); }
    .ca-datatable__table--pinned .ca-datatable__pin-start { box-shadow: inset calc(-1 * var(--ca-border-width)) 0 0 var(--ca-outline-subtle); }
    .ca-datatable__pin-end { box-shadow: inset var(--ca-border-width) 0 0 var(--ca-outline-subtle); }
    .ca-datatable__table--sticky .ca-datatable__thead .ca-datatable__pin-start {
      box-shadow: inset 0 calc(-1 * var(--ca-border-width)) 0 var(--ca-outline-subtle), inset calc(-1 * var(--ca-border-width)) 0 0 var(--ca-outline-subtle);
    }
    .ca-datatable__table--sticky .ca-datatable__thead .ca-datatable__pin-end {
      box-shadow: inset 0 calc(-1 * var(--ca-border-width)) 0 var(--ca-outline-subtle), inset var(--ca-border-width) 0 0 var(--ca-outline-subtle);
    }

    /* ── Row groups ───────────────────────────────────────────────────────── */
    .ca-datatable__group-row { background: var(--ca-surface-sunken, var(--ca-action-hover)); }
    .ca-datatable__tbody .ca-datatable__group-row:hover { background: var(--ca-surface-sunken, var(--ca-action-hover)); }
    .ca-datatable__tbody th.ca-datatable__group {
      padding: 0;
      text-align: left;
      font-weight: var(--ca-font-weight-semibold);
      font-size: var(--ca-font-size-label);
      color: var(--ca-text-secondary);
    }
    .ca-datatable__group-toggle {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      width: 100%;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
      text-align: left;
    }
    .ca-datatable__group-toggle { --ca-focus-offset: -2px; }
    .ca-datatable__group-toggle :global(.ca-datatable__group-chevron) {
      transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
    }
    .ca-datatable__group-toggle[aria-expanded='false'] :global(.ca-datatable__group-chevron) { transform: rotate(-90deg); }
    .ca-datatable__group-count { color: var(--ca-text-hint); font-variant-numeric: tabular-nums; }

    /* ── Row grip ─────────────────────────────────────────────────────────── */
    .ca-datatable__tbody td.ca-datatable__grip-cell,
    .ca-datatable__thead th.ca-datatable__grip-cell { width: var(--ca-touch-target); padding: 0; text-align: center; }
    .ca-datatable__grip {
      display: inline-grid;
      place-items: center;
      min-width: var(--ca-touch-target);
      min-height: var(--ca-touch-target);
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--ca-text-secondary);
      cursor: grab;
      touch-action: none;
      border-radius: var(--ca-radius-sm);
    }
    .ca-datatable__grip:hover { background: var(--ca-action-hover); }

    .ca-datatable__tbody td {
      padding: var(--ca-space-2-5) var(--ca-space-3);
      vertical-align: middle;
      white-space: nowrap;
      color: var(--ca-text-primary);
    }

    /* ── Empty panel (virgin) ─────────────────────────────────────────────── */
    .ca-datatable__empty-panel {
      flex: 1;
      min-height: calc(var(--ca-space-24) * 3 - var(--ca-space-2));
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--ca-radius-lg);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-raised);
    }

    /* ── Filtered no-results ──────────────────────────────────────────────── */
    .ca-datatable__no-results {
      padding: 0;
      text-align: center;
    }

    .ca-datatable__no-results-inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-12) var(--ca-space-6);
    }

    .ca-datatable__no-results-icon {
      width: var(--ca-control-height-lg);
      height: var(--ca-control-height-lg);
      border-radius: 50%;
      background: var(--ca-action-hover);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--ca-text-hint);
    }

    .ca-datatable__no-results-title {
      font-size: var(--ca-font-size-body1);
      font-family: var(--ca-font-display);
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      margin: 0;
    }

    .ca-datatable__no-results-sub {
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      margin: 0;
    }

    .ca-datatable__clear {
      margin-top: var(--ca-space-1);
      height: var(--ca-control-height-sm);
      padding: 0 var(--ca-control-px);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-control);
      background: transparent;
      cursor: pointer;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-datatable__clear:hover { background: var(--ca-action-hover); }

    /* ── Compact density ──────────────────────────────────────────────────── */
    .ca-datatable__table--compact .ca-datatable__thead th { height: var(--ca-control-height-sm); }
    .ca-datatable__table--compact .ca-datatable__tbody td { padding-block: var(--ca-space-1); }

    /* ── Cards (below md) ─────────────────────────────────────────────────── */
    .ca-datatable__cards { display: flex; flex-direction: column; min-width: 0; }
    .ca-datatable__card-list { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
    .ca-datatable__card-skeleton { padding: var(--ca-space-4) var(--ca-space-3); border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle); }
    .ca-datatable__sort {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
    }
    .ca-datatable__sort select {
      flex: 1;
      min-width: 0;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-2);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      color: var(--ca-text-primary);
      font: inherit;
    }
    .ca-datatable__group-bar { background: var(--ca-surface-sunken, var(--ca-action-hover)); border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle); font-weight: var(--ca-font-weight-semibold); font-size: var(--ca-font-size-label); color: var(--ca-text-secondary); }
}
</style>
