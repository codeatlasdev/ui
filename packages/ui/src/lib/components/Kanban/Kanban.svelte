<script lang="ts" module>
  import type { Snippet } from 'svelte';
  import type { PropertyVisible } from '../DisplayOptions/properties.js';

  export interface KanbanColumn<T> {
    id: string;
    label: string;
    /** Status colour of the header rail and the tab dot: any CSS colour or token (`var(--ca-info-main)`). */
    color?: string;
    /** Loaded cards, in display order. With `rows`, all of the column's cards; `getRow` says which row each sits in. */
    items: T[];
    /** Server-side count, shown in the header and used by "Load more (N)". Default: `items.length`. */
    total?: number;
    /** More cards exist on the server: shows the "Load more (N)" fallback and fires `onloadmore` near the end. */
    hasMore?: boolean;
    /** First page loading: skeleton cards instead of the list. */
    loading?: boolean;
    /** A next page is loading: skeleton cards after the last card. */
    loadingMore?: boolean;
    /**
     * Compact layout only: the stage stays out of the tab strip and the swipe track (a long funnel with
     * many empty stages) but is still a "Move to…" destination, and a "+N" button lists it with its count.
     * Picking it there shows it. The desktop board shows every column.
     */
    hidden?: boolean;
    /**
     * Desktop board: the column is a narrow strip (name and count, no cards) that still takes a drop and
     * opens on a click. Set by the app, it wins over `emptyColumns`; unset, an empty column follows
     * `emptyColumns`. The compact layout has tabs, not strips.
     */
    collapsed?: boolean;
    /** Work-in-progress limit: the header shows `n/limit` and marks the column over it. It never blocks a drop. */
    limit?: number;
    /** Status icon or dot (14px) before the title, in the column colour. */
    status?: Snippet;
  }

  /** A second axis: a swimlane across every column (an owner, a tag, a month). */
  export interface KanbanRow {
    id: string;
    label: string;
    /** Status colour of the row dot: any CSS colour or token. */
    status?: string;
    /** Collapsed by the app (wins over what the person toggled). */
    collapsed?: boolean;
    /** Server-side count of the whole row, shown in its header. Default: the cards of its cells. */
    total?: number;
  }

  export interface KanbanMove<T> {
    card: T;
    /** `row` is set when the board has `rows`. */
    from: { column: string; index: number; row?: string };
    to: { column: string; index: number; row?: string };
  }

  /**
   * `onmove` of a drop or a menu move of a selected card while `selection="multiple"` has several cards
   * selected. It is a `KanbanMove` of the dragged card (apps that ignore `cards` still move that one) plus
   * the whole list.
   */
  export interface KanbanMoveMany<T> extends KanbanMove<T> {
    /** Every card that moves, the dragged one first, the rest in board order. */
    cards: T[];
    /** Where each of `cards` came from, in the same order. */
    fromEach: { column: string; index: number; row?: string }[];
  }

  export interface KanbanCardState {
    dragging: boolean;
    /** Another card of the board is being dragged. */
    active: boolean;
    /** Whether a card property is on (the `properties` prop); true for every key without it. */
    visible: PropertyVisible;
  }
</script>

<script lang="ts" generics="T">
  import type { HTMLAttributes } from 'svelte/elements';
  import { Check, ChevronDown, ChevronLeft, ChevronRight, Ellipsis, EllipsisVertical, GripVertical, Plus } from '@lucide/svelte';
  import { onMount, tick, untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { kanban } from '../../i18n/groups/kanban.js';
  import { rovingFocus } from '../../primitives/index.js';
  import { useDnd } from '../../primitives/dnd.svelte.js';
  import type { HeadingLevel } from '../../types.js';
  import { announce } from '../../utils/announce.js';
  import IconButton from '../Button/IconButton.svelte';
  import DndLayer from '../DragAndDrop/DndLayer.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuLabel from '../DropdownMenu/DropdownMenuLabel.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import { sectionHeadingLevel } from '../PageShell/heading-context.js';
  import { propertyVisible, type DisplayProperties } from '../DisplayOptions/properties.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onselectionchange' | 'class' | 'role' | 'aria-label'> {
    columns: KanbanColumn<T>[];
    /** Stable id of a card. */
    getId: (card: T) => string;
    /** A card was moved (drag, keyboard or "Move to…"). Apply it to your data: `to.index` is always 0 with `drop="container"`. */
    onmove?: (move: KanbanMove<T>) => void;
    /** A column wants its next page (its list scrolled near the end, or "Load more" was pressed). */
    onloadmore?: (columnId: string) => void;
    /** Cards can be moved. `false` hides the menu and turns dragging off. Default true. */
    canMove?: boolean;
    /**
     * `container` (default): the column is the drop target, no insertion line, `to.index` is 0: right for
     * columns the server orders (newest first). `position`: the card lands between cards.
     */
    drop?: 'container' | 'position';
    /**
     * Force the mobile layout (one column at a time, tab strip). Default: automatic below the `sm`
     * breakpoint (600px) of the board's own width.
     */
    compact?: boolean;
    /**
     * Desktop board, columns without cards. `collapse` (default): a narrow strip that still takes a drop and
     * opens (all strips open while a card is dragged). `show`: the full column. `hide`: off the board,
     * listed in a "Hidden columns" panel that still takes a drop. A column that sets `collapsed` is never
     * touched by this rule. The compact layout puts empty stages at the end of the tab strip (`hide`: behind "+N").
     */
    emptyColumns?: 'show' | 'collapse' | 'hide';
    /** A column was collapsed or expanded (strip, "…" menu, "Collapse all"). With it, each header gets a "…" menu. */
    oncollapsechange?: (columnId: string, collapsed: boolean) => void;
    /** Shows a "+" button in each column header: add a card to that column. */
    onadd?: (columnId: string) => void;
    /** Extra items at the top of the column's "…" menu (a `DropdownMenuItem` each). Shows the menu. */
    columnMenu?: Snippet<[KanbanColumn<T>]>;
    /** With a `summary`: the count becomes a button that swaps the count and the summary. */
    onsummarychange?: (columnId: string, shown: boolean) => void;
    /**
     * Wheel over the board. `native` (default): only `deltaX`, Shift+wheel and a drag of the background move it
     * sideways; a vertical wheel over the background does nothing, over a list it scrolls the list.
     * `horizontal`: a vertical wheel over the gaps and empty lists also pans the board sideways.
     */
    wheelPan?: 'native' | 'horizontal';
    /** Desktop: fade the board edge that hides columns. Default false (the stage arrows still show). */
    edgeFade?: boolean;
    /**
     * A drag near the edge of the board, or of a column list, scrolls it. `edge`: width of the zone (px,
     * default 48). `speed`: top speed at the very edge (px per second, default 900). `false`: off.
     */
    autoScroll?: { edge?: number; speed?: number } | false;
    /**
     * `multiple`: X toggles the focused card, Shift+X and Shift+click add to the selection, Ctrl/Cmd+A
     * selects the column, Escape clears it, a touch screen gets a checkbox per card. Dragging a selected
     * card (or "Move to…") moves all of them: `onmove` receives a `KanbanMoveMany`. Default `none`.
     */
    selection?: 'none' | 'multiple';
    /** The selected card ids. Pass it to control the selection; without it the board keeps its own. */
    selected?: Set<string>;
    onselectionchange?: (ids: Set<string>) => void;
    /**
     * Space on a card opens this preview (a non-modal dialog by the card; Escape or a press outside closes
     * it). Space no longer lifts the card: Enter does, and a link card is lifted by drag or "Move to…".
     */
    peek?: Snippet<[T]>;
    /**
     * `card` (default): each column is a framed, tinted panel. `flat`: no column surface or border (the board
     * draws only the cards). `quiet`: flat columns with a status dot before the name (no rail), cards with a
     * hairline ring instead of a border, hover that only lightens the card, 13px/500 titles, no weight above 500.
     */
    variant?: 'card' | 'flat' | 'quiet';
    /**
     * The card properties the view shows (the `chips` value of a `DisplayOptions`: a `Set`, a list of keys or
     * `{ key: boolean }`). The `card` snippet gets `visible(key)` in its state to hide what is off.
     */
    properties?: DisplayProperties;
    /** `comfortable` (default) or `compact`: tighter card padding, list gap and chips (`CardChip`), about a fifth more cards per screen. */
    density?: 'comfortable' | 'compact';
    /**
     * `always` (default): the card's "Move to…" button sits in the row. `hover`: with a fine pointer it leaves
     * the row, shows on hover, focus and while its menu is open, and its room is always reserved (the body
     * pads by `--ca-kanban-move-gutter`, so nothing shifts or hides under it); touch keeps the row.
     */
    moveVisibility?: 'always' | 'hover';
    /**
     * Swimlanes: a second axis across every column. Each column keeps all of its cards in `items`; `getRow`
     * says which row a card sits in (a card with no row is in the first one, a card whose row is not listed
     * is not drawn). `from.index` and `to.index` count inside the cell (column by row).
     * Desktop: one sideways scroll, the column heads stick to the top, each row head sticks under them and its
     * label to the left; a card dropped in another row and column reports both in `onmove` (`to.row`).
     * Phone: the tabs stay one per column and each row is a collapsible group inside the active column.
     */
    rows?: KanbanRow[];
    /** Row id of a card, with `rows`. */
    getRow?: (card: T) => string | undefined;
    /** Rows with no cards: `hide` (default) takes no height, `collapse` keeps the head, `show` draws the cells. */
    emptyRows?: 'show' | 'collapse' | 'hide';
    /** A row was collapsed or expanded (its head, the `T` key, a "Collapse all rows" menu entry). */
    onrowcollapse?: (rowId: string, collapsed: boolean) => void;
    /** Replaces the label of a row head (the dot, the name and the count stay around it). */
    rowHeader?: Snippet<[KanbanRow]>;
    /** `box` (default): the board draws the card's border and background. `none`: the `card` snippet owns its chrome. */
    cardChrome?: 'box' | 'none';
    /**
     * Link target of a card. With it the card body is an `<a href>` (Enter follows the link, Space lifts the
     * card) instead of `div[role=button]`, so a card that is a link has no nested interactive control.
     */
    cardHref?: (card: T) => string | undefined;
    /**
     * Mobile only. `true` (default): the stages are one horizontal swipe track (scroll-snap, one column per
     * screen) and the tab strip follows it. `false`: one column at a time, the tab strip is the only way
     * to change stage.
     */
    swipeStages?: boolean;
    /** Compact (phone) layout: the stage shown. Default: the first stage with cards (#1064). */
    value?: string;
    /** Compact layout: the person picked or swiped to another stage. */
    onvaluechange?: (id: string) => void;
    /**
     * A grip on each card that starts a drag at once (no press and hold). `auto` (default): shown under a
     * coarse pointer. `always`: always. `none`: never (touch keeps the press and hold).
     */
    dragHandle?: 'auto' | 'always' | 'none';
    /** `columns`: the desktop board snaps to columns when scrolled. Default `none`. */
    snap?: 'columns' | 'none';
    /** Accessible name of the board. */
    label?: string;
    /**
     * Heading level of the column titles (2–6). Only the tag changes, never the look. Default 2
     * (inside a `PageShell` the page's section level), so a board under the page `<h1>` keeps the
     * heading order; pass 3 when the board sits under an `<h2>`. The mobile tab layout renders no
     * column headings.
     */
    headingLevel?: HeadingLevel;
    /** Distance from the end of a column list (px) at which `onloadmore` fires. Default 240. */
    nearEnd?: number;
    class?: string;
    /** Card content. The card wrapper, handle, drag state and "Move to…" button are the board's. */
    card: Snippet<[T, KanbanCardState]>;
    /** Shown in an empty, expanded column; `dragging` is true while a card is being dragged. Without it the column is a quiet line that says where to drop only during a drag. */
    empty?: Snippet<[KanbanColumn<T>, { canMove: boolean; dragging: boolean }]>;
    /** Replaces the column title row (colour rail, title, count). */
    header?: Snippet<[KanbanColumn<T>]>;
    /**
     * Extra content for each column, rendered after the count (a money total, a weight, a progress
     * hint) while the colour rail, title and count stay. On the mobile tab layout it shows as a row
     * above the active column's cards. Ignored when `header` replaces the title row.
     */
    summary?: Snippet<[KanbanColumn<T>]>;
  }

  let {
    columns,
    getId,
    onmove,
    onloadmore,
    canMove = true,
    drop = 'container',
    compact,
    variant = 'card',
    properties,
    rows,
    getRow,
    emptyRows = 'hide',
    onrowcollapse,
    rowHeader,
    density = 'comfortable',
    moveVisibility = 'always',
    cardChrome = 'box',
    cardHref,
    swipeStages = true,
    value,
    onvaluechange,
    dragHandle = 'auto',
    snap = 'none',
    label,
    headingLevel,
    nearEnd = 240,
    class: className = '',
    card,
    empty,
    header,
    summary,
    emptyColumns = 'collapse',
    oncollapsechange,
    onadd,
    columnMenu,
    onsummarychange,
    wheelPan = 'native',
    edgeFade = false,
    autoScroll = {},
    selection = 'none',
    selected: selectedProp,
    onselectionchange,
    peek,
    ...rest
  }: Props = $props();

  const t = useMessages(kanban);
  const dnd = useDnd({ threshold: 5, holdMs: 250 });
  const uid = $props.id();
  // Read once at init: context lookups are only valid during component initialisation.
  const inheritedLevel = sectionHeadingLevel(2);
  const level = $derived(headingLevel ?? inheritedLevel);

  let root = $state<HTMLElement>();
  let board = $state<HTMLElement>();
  let width = $state(1024);
  const mobile = $derived(compact ?? width < 600);
  const swipe = $derived(mobile && swipeStages);
  // `auto` shows the grip under a coarse pointer, which only the browser can tell: follow the media query.
  let coarse = $state(false);
  const showGrip = $derived(canMove && (dragHandle === 'always' || (dragHandle === 'auto' && coarse)));
  const SEP = '\u001f';
  /** The cards of a column, or of its cell in a row. Without `row`: every card of the column. */
  const itemsIn = (c: KanbanColumn<T>, row?: KanbanRow): T[] =>
    row === undefined ? c.items : c.items.filter((x) => (getRow?.(x) ?? rows?.[0]?.id) === row.id);
  const total = (c: KanbanColumn<T>) => c.total ?? itemsIn(c).length;
  const rowsOn = $derived(rows !== undefined);
  const cellId = (c: KanbanColumn<T>, row?: KanbanRow) => (row ? `${c.id}${SEP}${row.id}` : c.id);
  const cellLabel = (c: KanbanColumn<T>, row?: KanbanRow) => (row ? `${c.label} · ${row.label}` : c.label);
  const rowCount = (r: KanbanRow) => r.total ?? columns.reduce((n, c) => n + itemsIn(c, r).length, 0);
  let rowToggled = $state<Record<string, boolean>>({});
  const rowFolded = (r: KanbanRow) => r.collapsed ?? rowToggled[r.id] ?? (emptyRows === 'collapse' && rowCount(r) === 0);
  const visibleRows = $derived((rows ?? []).filter((r) => emptyRows !== 'hide' || rowCount(r) > 0));
  function setRowCollapsed(r: KanbanRow, next: boolean) {
    rowToggled[r.id] = next;
    onrowcollapse?.(r.id, next);
    announce(next ? t().kanban.collapsedNow(r.label) : t().kanban.expandedNow(r.label));
  }
  /** Every cell a card can go to: column by row. */
  const targets = $derived(
    rowsOn ? visibleRows.flatMap((r) => columns.map((o) => ({ o, r }))) : columns.map((o) => ({ o, r: undefined as KanbanRow | undefined })),
  );
  /** Keyboard drag in a row: the cell the arrow keys lead to (same row across columns, same column across rows). */
  function neighbourCell(c: KanbanColumn<T>, row: KanbanRow, key: string): string | undefined {
    const ci = boardColumns.findIndex((x) => x.id === c.id);
    const ri = visibleRows.findIndex((x) => x.id === row.id);
    const col = key === 'ArrowRight' ? boardColumns[ci + 1] : key === 'ArrowLeft' ? boardColumns[ci - 1] : c;
    const r = key === 'ArrowDown' ? visibleRows[ri + 1] : key === 'ArrowUp' ? visibleRows[ri - 1] : row;
    return col && r ? cellId(col, r) : undefined;
  }
  function setAllRows(next: boolean) {
    for (const r of visibleRows) if (rowFolded(r) !== next) setRowCollapsed(r, next);
  }
  let selected = $state<string | undefined>(untrack(() => value));
  $effect.pre(() => {
    if (value !== undefined) selected = value;
  });
  // Compact: a `hidden` stage stays out of the strip and the track until it is picked from "+N" or set
  // as `value`; once picked it stays, so a swipe away never pulls a column out from under the track.
  let revealed = $state<string[]>([]);
  // What the person toggled; a `collapsed` the app sets on the column wins (controlled).
  let toggled = $state<Record<string, boolean>>({});
  let summaryOn = $state<Record<string, boolean>>({});
  // Empty and left to the `emptyColumns` rule (a loading first page is not empty).
  const autoEmpty = (c: KanbanColumn<T>) =>
    c.collapsed === undefined && toggled[c.id] === undefined && !c.loading && total(c) === 0;
  const isCollapsed = (c: KanbanColumn<T>) =>
    !mobile && (c.collapsed ?? toggled[c.id] ?? (emptyColumns === 'collapse' && autoEmpty(c)));
  const isOffBoard = (c: KanbanColumn<T>) => !mobile && emptyColumns === 'hide' && autoEmpty(c);
  const shown = $derived.by(() => {
    if (!mobile) return columns;
    const list = columns.filter(
      (c) => (!c.hidden && !(emptyColumns === 'hide' && autoEmpty(c))) || revealed.includes(c.id) || c.id === value,
    );
    // Empty stages go to the end of the strip.
    return emptyColumns === 'collapse' ? [...list.filter((c) => !autoEmpty(c)), ...list.filter(autoEmpty)] : list;
  });
  const boardColumns = $derived(shown.filter((c) => !isOffBoard(c)));
  const offBoard = $derived(shown.filter(isOffBoard));
  const tucked = $derived(mobile ? columns.filter((c) => !shown.includes(c)) : []);
  // One key per set of shown stages: the swipe track re-attaches only when the set changes.
  const shownKey = $derived(shown.map((c) => c.id).join('\n'));
  const dragging = $derived(dnd.active !== null);
  /** Grid tracks of the desktop board with rows: a folded column is a strip (it opens while dragging, in CSS). */
  const tracks = $derived(
    boardColumns.map((c) => (isCollapsed(c) ? 'var(--ca-kanban-fold-track)' : 'var(--ca-kanban-col-width, clamp(15rem, 22vw, 20rem))')).join(' '),
  );
  const visible = $derived(propertyVisible(properties));

  async function setCollapsed(c: KanbanColumn<T>, next: boolean) {
    toggled[c.id] = next;
    oncollapsechange?.(c.id, next);
    announce(next ? t().kanban.collapsedNow(c.label) : t().kanban.expandedNow(c.label));
    // The control that was pressed leaves with the change: hand the focus to its successor.
    await tick();
    const sel = `[data-kanban-column="${CSS.escape(c.id)}"]`;
    const el = root?.querySelector<HTMLElement>(next ? `${sel} .ca-kanban__fold` : sel);
    // An opened column is not a control: it takes focus programmatically only.
    if (!next) el?.setAttribute('tabindex', '-1');
    el?.focus();
  }
  function setAll(next: boolean) {
    for (const c of boardColumns) if (isCollapsed(c) !== next) setCollapsed(c, next);
  }
  function toggleSummary(c: KanbanColumn<T>) {
    summaryOn[c.id] = !summaryOn[c.id];
    onsummarychange?.(c.id, summaryOn[c.id]);
  }
  // No stage chosen: open on the first one with cards, not on an empty first stage (#1064).
  const current = $derived(
    columns.find((c) => c.id === selected) ?? shown.find((c) => total(c) > 0) ?? shown[0],
  );
  // The active tab is always inside the strip, after a tap, a swipe or a controlled `value`.
  $effect(() => {
    const id = current?.id;
    if (!mobile || id === undefined) return;
    document.getElementById(`${uid}-tab-${id}`)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  });
  let fade = $state<'start' | 'end' | 'both' | undefined>();

  const byId = (id: string) => {
    for (const c of columns) {
      for (const r of rows ?? [undefined]) {
        const list = itemsIn(c, r);
        const i = list.findIndex((x) => getId(x) === id);
        if (i >= 0) return { column: c, row: r, index: i, card: list[i] };
      }
    }
    return undefined;
  };
  const cardName = (id: string) => {
    const el = root?.querySelector(`[data-dnd-item="${CSS.escape(id)}"] .ca-kanban__body`);
    return (el?.textContent ?? id).trim().replace(/\s+/g, ' ') || id;
  };

  // ── Selection (selection="multiple") ──────────────────────────────────────
  let picked = $state(new Set<string>());
  const chosen = $derived(selection === 'multiple' ? (selectedProp ?? picked) : new Set<string>());
  function select(next: Set<string>) {
    picked = next;
    onselectionchange?.(next);
    if (next.size) announce(t().kanban.selected(next.size));
  }
  function toggleCard(id: string, add: boolean) {
    const next = add ? new Set(chosen) : new Set<string>(chosen.has(id) && chosen.size === 1 ? [] : [id]);
    if (add) next.has(id) ? next.delete(id) : next.add(id);
    select(next);
  }
  /** The selected cards that are on the board, in board order. */
  const boardOrder = () => columns.flatMap((c) => itemsIn(c).map(getId)).filter((id) => chosen.has(id));

  const at = (column: string, index: number, row?: string) => (row === undefined ? { column, index } : { column, index, row });

  function commit(cardId: string, toColumn: string, toIndex: number, toRow?: string) {
    const hit = byId(cardId);
    if (!hit) return;
    const move = {
      card: hit.card,
      from: at(hit.column.id, hit.index, hit.row?.id),
      to: at(toColumn, toIndex, toRow),
    };
    if (chosen.size > 1 && chosen.has(cardId)) {
      const ids = [cardId, ...boardOrder().filter((id) => id !== cardId)];
      const hits = ids.flatMap((id) => byId(id) ?? []);
      select(new Set());
      const many: KanbanMoveMany<T> = {
        ...move,
        cards: hits.map((h) => h.card),
        fromEach: hits.map((h) => at(h.column.id, h.index, h.row?.id)),
      };
      return onmove?.(many);
    }
    onmove?.(move);
  }

  function ondrop(e: { id: string; to: { container: string; index: number } }) {
    // A cell of a row is `<column id><SEP><row id>`.
    const [column, row] = e.to.container.split(SEP);
    commit(e.id, column, drop === 'container' ? 0 : e.to.index, row);
  }

  function moveTo(cardId: string, column: KanbanColumn<T>, row?: KanbanRow) {
    const name = cardName(cardId);
    const count = chosen.has(cardId) ? chosen.size : 1;
    commit(cardId, column.id, 0, row?.id);
    const where = cellLabel(column, row);
    announce(count > 1 ? t().kanban.movedMany(count, where) : t().kanban.moved(name, where));
  }

  // Compact: "Move to…" and the "+N" stage list are one bottom sheet (#1064), not a menu by the button.
  let sheetOpen = $state(false);
  /** The card being moved; undefined while the sheet lists the hidden stages. */
  let sheetCard = $state<string>();
  function openSheet(cardId?: string) {
    sheetCard = cardId;
    sheetOpen = true;
  }
  async function pick(column: KanbanColumn<T>) {
    sheetOpen = false;
    if (sheetCard !== undefined) return moveTo(sheetCard, column);
    if (!revealed.includes(column.id)) revealed = [...revealed, column.id];
    await tick();
    selectTab(column.id);
  }

  // ── Board: measure width and edge fade ────────────────────────────────────
  function measureFade() {
    if (!board) return;
    const max = board.scrollWidth - board.clientWidth;
    const atStart = board.scrollLeft < 1;
    const atEnd = board.scrollLeft > max - 1;
    fade = max < 1 || mobile ? undefined : atStart ? 'end' : atEnd ? 'start' : 'both';
    refocusArrow();
  }

  // Stage arrows (desktop): one on each side that has hidden columns, inside the fade.
  const arrowPrev = $derived(fade === 'start' || fade === 'both');
  const arrowNext = $derived(fade === 'end' || fade === 'both');
  let pressed: 'prev' | 'next' | undefined;
  function scrollStages(dir: 1 | -1) {
    const col = board?.querySelector<HTMLElement>('[data-kanban-column]');
    if (!board || !col) return;
    pressed = dir > 0 ? 'next' : 'prev';
    const gap = parseFloat(getComputedStyle(board).columnGap) || 0;
    board.scrollBy({ left: dir * (col.getBoundingClientRect().width + gap), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  // The pressed arrow leaves with the last hidden column of its side: hand the focus to the other one
  // instead of dropping it on <body>.
  async function refocusArrow() {
    if (!pressed || (pressed === 'next' ? arrowNext : arrowPrev)) return;
    const was = pressed;
    pressed = undefined;
    await tick();
    if (document.activeElement && document.activeElement !== document.body) return;
    root?.querySelector<HTMLElement>(`.ca-kanban__nav--${was === 'next' ? 'prev' : 'next'} button`)?.focus();
  }

  onMount(() => {
    const mq = matchMedia('(pointer: coarse)');
    coarse = mq.matches;
    const onCoarse = (e: MediaQueryListEvent) => (coarse = e.matches);
    mq.addEventListener('change', onCoarse);
    if (!root || !board) return () => mq.removeEventListener('change', onCoarse);
    width = root.clientWidth;
    const ro = new ResizeObserver(() => {
      width = root?.clientWidth ?? width;
      measureFade();
    });
    ro.observe(root);
    ro.observe(board);
    measureFade();
    return () => {
      ro.disconnect();
      mq.removeEventListener('change', onCoarse);
    };
  });
  $effect(() => {
    mobile;
    columns.length;
    queueMicrotask(measureFade);
  });

  // ── Board pan (mouse on the background) and wheel → sideways ──────────────
  function pan(node: HTMLElement) {
    let id = -1;
    let startX = 0;
    let startLeft = 0;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      // Only the empty background pans (the board itself, never a column, card or control).
      if (e.target !== node) return;
      id = e.pointerId;
      startX = e.clientX;
      startLeft = node.scrollLeft;
      node.setAttribute('data-panning', '');
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      node.scrollLeft = startLeft - (e.clientX - startX);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      node.removeAttribute('data-panning');
    };
    // `wheelPan="horizontal"`: a vertical wheel over the gaps scrolls the board sideways; trackpad deltaX and
    // wheels over a column list (which scrolls itself) stay native. `native` leaves only Shift+wheel to us. The target is decided on the first tick of a
    // gesture and held until the wheel rests (160 ms between event.timeStamp values, not between handler runs: a main
    // thread busy for longer delivers the queued ticks late but stamped close together, #1412): the board
    // slides under a still cursor, and re-deciding per event handed the rest of the gesture to the list now under it (#1049).
    // Shift+wheel is always sideways, over a list too.
    let lock: 'board' | 'native' | null = null;
    let lastTick = -Infinity;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      if (e.timeStamp - lastTick > 160) lock = null;
      lastTick = e.timeStamp;
      const vertical = Math.abs(e.deltaY) > Math.abs(e.deltaX);
      if (lock === null) {
        const inList = (e.target as Element).closest('.ca-kanban__list');
        const listScrolls = !!inList && inList.scrollHeight > inList.clientHeight;
        lock = vertical && (e.shiftKey || (wheelPan === 'horizontal' && !listScrolls)) ? 'board' : 'native';
      }
      if (lock !== 'board' || !vertical || node.scrollWidth <= node.clientWidth) return;
      e.preventDefault();
      node.scrollLeft += e.deltaY;
    };
    node.addEventListener('pointerdown', onDown);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      node.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      node.removeEventListener('wheel', onWheel);
    };
  }

  // ── Per-column infinite scroll ────────────────────────────────────────────
  function nearEndWatch(node: HTMLElement, getColumn: () => KanbanColumn<T>) {
    let asked = -1;
    const check = () => {
      const c = getColumn();
      if (!c.hasMore || c.loading || c.loadingMore) return;
      const left = node.scrollHeight - node.scrollTop - node.clientHeight;
      // One request per page: wait until the item count changes before asking again.
      const n = itemsIn(c).length;
      if (left <= nearEnd && asked !== n) {
        asked = n;
        onloadmore?.(c.id);
      }
    };
    node.addEventListener('scroll', check, { passive: true });
    return () => node.removeEventListener('scroll', check);
  }

  function loadMore(c: KanbanColumn<T>) {
    onloadmore?.(c.id);
  }

  // Shift+click adds a card to the selection and does not follow a link.
  function onBoardClick(e: MouseEvent) {
    if (selection !== 'multiple' || !e.shiftKey || !(e.target instanceof Element)) return;
    const id = e.target.closest<HTMLElement>('[data-card-id]')?.dataset.cardId;
    if (id === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    toggleCard(id, true);
  }

  // ── Peek: Space on a card opens a non-modal preview beside it ─────────────
  let peekId = $state<string>();
  let peekAt = $state({ left: 0, top: 0 });
  function openPeek(id: string) {
    const r = root?.querySelector(`[data-card-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    if (!r) return;
    const wide = 320;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - wide - 8));
    // Below the card, or above it when there is no room below.
    const below = r.bottom + 8;
    peekAt = { left, top: below + 200 > window.innerHeight ? Math.max(8, r.top - 8 - 200) : below };
    peekId = id;
  }
  function closePeek() {
    peekId = undefined;
  }
  $effect(() => {
    if (peekId === undefined) return;
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.ca-kanban__peek')) closePeek();
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  });
  $effect(() => {
    if (dnd.active !== null) peekId = undefined;
  });

  // ── Arrow navigation between cards (nothing lifted) ───────────────────────
  // Once a card is lifted the drag engine owns the arrows (they move the card); before that, Up and Down
  // move focus inside a column and Left and Right to the same index of the neighbouring column.
  // The shortcuts of a focused card (the board's help, also in the docs): X, Shift+X, Ctrl/Cmd+A, Escape
  // (selection), Space (peek), Alt+Shift+Up/Down (top, bottom), Home, End, PageUp, PageDown, Shift+Left/Right.
  /** The card lists on screen, in document order (a folded column or row has none to land on). */
  const lists = () => [...(root?.querySelectorAll<HTMLElement>('.ca-kanban__list[data-kanban-list-col]') ?? [])].filter((l) => !l.closest('[hidden], [data-collapsed]'));
  function onBoardKeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || dnd.active !== null) return;
    if (e.key === 'Escape') {
      if (peekId !== undefined) closePeek();
      else if (chosen.size) select(new Set());
      else return;
      e.stopPropagation();
      return;
    }
    const body = (e.target as Element).closest<HTMLElement>('.ca-kanban__body');
    if (!body || e.target !== body) return;
    const list = body.closest<HTMLElement>('.ca-kanban__list');
    if (!list || list.dataset.kanbanListCol === undefined) return;
    const bodies = (l: Element) => [...l.querySelectorAll<HTMLElement>('.ca-kanban__body')];
    const cardId = body.closest<HTMLElement>('[data-card-id]')?.dataset.cardId;
    if (cardId === undefined) return;
    const column = columns.find((c) => c.id === list.dataset.kanbanListCol);
    const cellRow = rows?.find((r) => r.id === list.dataset.kanbanListRow);
    const plain = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

    if (selection === 'multiple' && !e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      return toggleCard(cardId, e.shiftKey);
    }
    if (selection === 'multiple' && (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      return select(new Set(column ? (cellRow === undefined ? itemsIn(column) : itemsIn(column, cellRow)).map(getId) : []));
    }
    if (peek && e.key === ' ' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      return peekId === cardId ? closePeek() : openPeek(cardId);
    }
    if (canMove && drop === 'position' && column && e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const cell = itemsIn(column, cellRow);
      const here = cell.findIndex((x) => getId(x) === cardId);
      const to = e.key === 'ArrowUp' ? 0 : cell.length - 1;
      if (here !== to) {
        commit(cardId, column.id, to, cellRow?.id);
        announce(e.key === 'ArrowUp' ? t().kanban.movedTop(cardName(cardId)) : t().kanban.movedBottom(cardName(cardId)));
      }
      return;
    }
    if (e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      return scrollStages(e.key === 'ArrowRight' ? 1 : -1);
    }
    if (!plain) return;
    if (e.key.toLowerCase() === 't' && cellRow) {
      e.preventDefault();
      return setRowCollapsed(cellRow, !rowFolded(cellRow));
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const all = bodies(list);
      return all[e.key === 'Home' ? 0 : all.length - 1]?.focus();
    }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      return list.scrollBy({ top: (e.key === 'PageDown' ? 1 : -1) * list.clientHeight * 0.9, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const mine = bodies(list);
    const at = mine.indexOf(body);
    let next: HTMLElement | undefined;
    if (e.key === 'ArrowDown') next = mine[at + 1];
    else if (e.key === 'ArrowUp') next = mine[at - 1];
    else {
      // Left and right stay in the row; skip columns with no card to land on.
      const peers = lists().filter((l) => l.dataset.kanbanListRow === list.dataset.kanbanListRow);
      const step = e.key === 'ArrowRight' ? 1 : -1;
      for (let i = peers.indexOf(list) + step; i >= 0 && i < peers.length; i += step) {
        const cards = bodies(peers[i]);
        if (cards.length) {
          next = cards[Math.min(at, cards.length - 1)];
          break;
        }
      }
    }
    // At the end of a cell, up and down go on to the neighbouring row of the same column.
    if (!next && cellRow && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const col = lists().filter((l) => l.dataset.kanbanListCol === list.dataset.kanbanListCol);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      for (let i = col.indexOf(list) + step; i >= 0 && i < col.length; i += step) {
        const cards = bodies(col[i]);
        if (cards.length) {
          next = e.key === 'ArrowDown' ? cards[0] : cards[cards.length - 1];
          break;
        }
      }
    }
    e.preventDefault();
    e.stopPropagation();
    next?.focus();
  }

  // ── Tab strip (mobile) ────────────────────────────────────────────────────
  function tabsRoving(node: HTMLElement) {
    return rovingFocus(node, { selector: '[role="tab"]', orientation: 'horizontal' });
  }
  function selectTab(id: string) {
    if (id !== current?.id) onvaluechange?.(id);
    selected = id;
    if (swipe && !syncing) {
      // The tab drives the track; the observer below drives the tab while the user swipes.
      const col = board?.querySelector<HTMLElement>(`[data-kanban-column="${CSS.escape(id)}"]`);
      col?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: reducedMotion() ? 'instant' : 'smooth' });
    }
  }
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Swipe track: the column that fills the board is the selected stage.
  let syncing = false;
  function trackSync(node: HTMLElement) {
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = (hit?.target as HTMLElement | undefined)?.dataset.kanbanColumn;
        if (!id || id === selected) return;
        const changed = id !== current?.id;
        syncing = true;
        selected = id;
        if (changed) onvaluechange?.(id);
        syncing = false;
      },
      { root: node, threshold: 0.6 },
    );
    // Open on the current stage (the first with cards, or `value`), not on the track's first column.
    // Read once, untracked: a tracked read re-ran this attachment on every stage change, recreating the
    // observer mid-scroll, which reported the previous column and undid the change.
    const start = untrack(() => current?.id);
    if (start !== undefined && start !== untrack(() => shown[0]?.id))
      node.querySelector<HTMLElement>(`[data-kanban-column="${CSS.escape(start)}"]`)?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'instant' });
    for (const col of node.querySelectorAll('[data-kanban-column]')) io.observe(col);
    return () => io.disconnect();
  }
</script>

<div {...rest}
  bind:this={root}
  class="ca-kanban {className}"
  class:ca-kanban--mobile={mobile}
  class:ca-kanban--swipe={swipe}
  class:ca-kanban--snap={snap === 'columns' && !mobile}
  class:ca-kanban--rows={rowsOn && !mobile}
  class:ca-kanban--fade={edgeFade}
  class:ca-kanban--flat={variant === 'flat' || variant === 'quiet'}
  class:ca-kanban--quiet={variant === 'quiet'}
  class:ca-kanban--tight={density === 'compact'}
  class:ca-kanban--move-hover={moveVisibility === 'hover' && !mobile}
  class:ca-kanban--bare={cardChrome === 'none'}
  role="region"
  aria-label={label ?? t().kanban.board}
  data-fade={fade}
>
  <DndLayer {dnd} />
  {#if selection === 'multiple'}
    <span id="{uid}-sel" class="ca-sr-only">{t().kanban.selectedCard}</span>
  {/if}

  {#snippet tablist()}
    <div class="ca-kanban__tabs" role="tablist" aria-label={t().kanban.stages} {@attach tabsRoving}>
      {#each shown as c (c.id)}
        <button
          type="button"
          role="tab"
          id="{uid}-tab-{c.id}"
          class="ca-kanban__tab"
          aria-selected={current?.id === c.id}
          aria-controls="{uid}-panel-{c.id}"
          tabindex={current?.id === c.id ? 0 : -1}
          onclick={() => selectTab(c.id)}
          onfocus={() => selectTab(c.id)}
        >
          <span class="ca-kanban__dot" style:--ca-kanban-color={c.color} aria-hidden="true"></span>
          <span class="ca-kanban__tab-label">{c.label}</span>
          <span class="ca-kanban__count">{total(c)}</span>
        </button>
      {/each}
    </div>
  {/snippet}
{#snippet list(c: KanbanColumn<T>, row: KanbanRow | undefined, folded: boolean)}
  {@const cards = itemsIn(c, row)}
        <ul
          class="ca-kanban__list"
          aria-label={row ? t().kanban.cell(c.label, row.label, cards.length) : t().kanban.column(c.label, total(c))}
          aria-hidden={folded ? 'true' : undefined}
          data-kanban-list-col={c.id}
          data-kanban-list-row={row?.id}
          {@attach (node) => nearEndWatch(node, () => c)}
          {@attach dnd.scroller(() => ({ axis: 'y', edge: autoScroll ? autoScroll.edge : undefined, speed: autoScroll ? autoScroll.speed : undefined, disabled: autoScroll === false || folded, exclusive: autoScroll === false }))}
          {@attach dnd.sortable(() => ({
            id: cellId(c, row),
            group: 'kanban',
            label: cellLabel(c, row),
            drop,
            // A link card keeps Enter for the link (Space lifts); the body is then the handle, because an
            // anchor is neither the item nor a button.
            handle: cardHref ? '.ca-kanban__body, .ca-kanban__grip' : undefined,
            instantTouch: showGrip ? '.ca-kanban__grip' : undefined,
            liftKeys: peek ? (cardHref ? [] : ['Enter']) : cardHref ? [' '] : undefined,
            disabled: !canMove,
            getItems: () => itemsIn(c, row).map(getId),
            navigate: row ? (key) => neighbourCell(c, row, key) : undefined,
            getLabel: cardName,
            onDrop: ondrop,
          }))}
        >
          {#if folded}
            <!-- The strip button is the column; this list only takes the drop. -->
          {:else if c.loading}
            {#each { length: 3 } as _, i (i)}
              <li class="ca-kanban__skeleton" aria-hidden="true"></li>
            {/each}
          {:else}
            {#each cards as item (getId(item))}
              {@const id = getId(item)}
              {@const href = cardHref?.(item)}
              {@const isChosen = chosen.has(id)}
              {@const describedby = isChosen ? `${dnd.instructionsId} ${uid}-sel` : dnd.instructionsId}
              <li class="ca-kanban__card" data-dnd-item={id} data-card-id={id} data-selected={isChosen ? '' : undefined}>
                {#if selection === 'multiple' && (coarse || mobile)}
                  <button
                    type="button"
                    class="ca-kanban__select"
                    aria-pressed={isChosen}
                    aria-label={t().kanban.select(cardName(id))}
                    onclick={() => toggleCard(id, true)}
                  >
                    <span class="ca-kanban__check" aria-hidden="true">
                      {#if isChosen}<Check size={14} />{/if}
                    </span>
                  </button>
                {/if}
                {#if showGrip}
                  <button
                    type="button"
                    class="ca-kanban__grip"
                    aria-label={t().kanban.grip(cardName(id))}
                    aria-describedby={dnd.instructionsId}
                  >
                    <GripVertical size={16} aria-hidden="true" />
                  </button>
                {/if}
                {#if canMove && href}
                  <a class="ca-kanban__body" {href} aria-describedby={describedby} draggable="false">
                    {@render card(item, { dragging: dnd.active === id, active: dnd.active !== null, visible })}
                  </a>
                {:else if canMove}
                  <div
                    class="ca-kanban__body"
                    tabindex="0"
                    role="button"
                    aria-describedby={describedby}
                    aria-haspopup={peek ? 'dialog' : undefined}
                    aria-expanded={peek ? peekId === id : undefined}
                  >
                    {@render card(item, { dragging: dnd.active === id, active: dnd.active !== null, visible })}
                  </div>
                {:else if href}
                  <a class="ca-kanban__body" {href} draggable="false">
                    {@render card(item, { dragging: false, active: false, visible })}
                  </a>
                {:else}
                  <div class="ca-kanban__body">
                    {@render card(item, { dragging: false, active: false, visible })}
                  </div>
                {/if}
                {#if canMove && mobile}
                  <button
                    type="button"
                    class="ca-kanban__move"
                    aria-label={t().kanban.moveTo(cardName(id))}
                    aria-haspopup="dialog"
                    onclick={() => openSheet(id)}
                  >
                    <EllipsisVertical size={16} aria-hidden="true" />
                  </button>
                {:else if canMove}
                  <DropdownMenu side="bottom" align="end">
                    {#snippet triggerChild(props)}
                      <button
                        type="button"
                        class="ca-kanban__move"
                        aria-label={t().kanban.moveTo(cardName(id))}
                        {...props}
                      >
                        <EllipsisVertical size={16} aria-hidden="true" />
                      </button>
                    {/snippet}
                    <DropdownMenuLabel>{t().kanban.moveToLabel}</DropdownMenuLabel>
                    {#each targets.filter((x) => !(x.o.id === c.id && x.r?.id === row?.id)) as x (cellId(x.o, x.r))}
                      <DropdownMenuItem onclick={() => moveTo(id, x.o, x.r)}>{cellLabel(x.o, x.r)}</DropdownMenuItem>
                    {/each}
                  </DropdownMenu>
                {/if}
              </li>
            {:else}
              <li class="ca-kanban__empty">
                {#if empty}
                  {@render empty(c, { canMove, dragging })}
                {:else if mobile}
                  {t().kanban.empty}
                {:else if dragging}
                  {t().kanban.dropIn(cellLabel(c, row))}
                {/if}
              </li>
            {/each}
            {#if c.loadingMore}
              {#each { length: 2 } as _, i (i)}
                <li class="ca-kanban__skeleton" aria-hidden="true"></li>
              {/each}
            {/if}
          {/if}
        </ul>
{/snippet}
{#snippet head(c: KanbanColumn<T>, folded: boolean)}
  {@const over = c.limit !== undefined && total(c) > c.limit}
        {#if folded}
          <button
            type="button"
            id="{uid}-strip-{c.id}"
            class="ca-kanban__fold"
            aria-expanded="false"
            aria-label={t().kanban.collapsedColumn(c.label, total(c))}
            aria-describedby={canMove ? dnd.instructionsId : undefined}
            onclick={() => setCollapsed(c, false)}
            onkeydown={(e) => {
              if (e.key === '\\') {
                e.preventDefault();
                setCollapsed(c, false);
              }
            }}
          >
            <span class="ca-kanban__fold-name">{c.label}</span>
            <span class="ca-kanban__count">{total(c)}</span>
            {#if dragging}
              <span class="ca-kanban__fold-drop">{t().kanban.dropIn(c.label)}</span>
            {/if}
          </button>
        {:else}
          <svelte:element this={rowsOn ? 'div' : 'header'} class="ca-kanban__head">
            {#if header}
              {@render header(c)}
            {:else}
              {#if variant === 'quiet'}
                <span class="ca-kanban__dot" aria-hidden="true"></span>
              {:else}
                <span class="ca-kanban__rail" aria-hidden="true"></span>
              {/if}
              {#if c.status}
                <span class="ca-kanban__status" aria-hidden="true">{@render c.status()}</span>
              {/if}
              <svelte:element this={`h${level}`} class="ca-kanban__title" id="{uid}-h-{c.id}">{c.label}</svelte:element>
              {#if summary && onsummarychange}
                <button type="button" class="ca-kanban__count ca-kanban__count--toggle" aria-pressed={!!summaryOn[c.id]} onclick={() => toggleSummary(c)}>
                  {#if summaryOn[c.id]}{@render summary(c)}{:else}{total(c)}{/if}
                </button>
              {:else}
                <span class="ca-kanban__count" data-over-limit={over ? '' : undefined}>
                  {#if c.limit !== undefined}
                    <span aria-hidden="true">{total(c)}/{c.limit}</span>
                    <span class="ca-sr-only">{over ? t().kanban.overLimit(total(c), c.limit) : t().kanban.limit(total(c), c.limit)}</span>
                  {:else}
                    {total(c)}
                  {/if}
                </span>
                {#if summary}
                  <span class="ca-kanban__summary">{@render summary(c)}</span>
                {/if}
              {/if}
              {#if onadd}
                <button type="button" class="ca-kanban__hbtn" aria-label={t().kanban.addTo(c.label)} onclick={() => onadd(c.id)}>
                  <Plus size={14} aria-hidden="true" />
                </button>
              {/if}
              {#if oncollapsechange || columnMenu}
                <DropdownMenu side="bottom" align="end">
                  {#snippet triggerChild(props)}
                    <button type="button" class="ca-kanban__hbtn" aria-label={t().kanban.columnActions(c.label)} {...props}>
                      <Ellipsis size={14} aria-hidden="true" />
                    </button>
                  {/snippet}
                  {#if columnMenu}{@render columnMenu(c)}{/if}
                  <DropdownMenuItem onclick={() => setCollapsed(c, true)}>{t().kanban.collapse}</DropdownMenuItem>
                  <DropdownMenuItem onclick={() => setAll(true)}>{t().kanban.collapseAll}</DropdownMenuItem>
                  <DropdownMenuItem onclick={() => setAll(false)}>{t().kanban.expandAll}</DropdownMenuItem>
                </DropdownMenu>
              {/if}
            {/if}
          </svelte:element>
        {/if}
{/snippet}
{#snippet rowhead(r: KanbanRow, folded: boolean)}
  <button
    type="button"
    class="ca-kanban__rowbtn"
    aria-expanded={!folded}
    aria-label={t().kanban.row(r.label, rowCount(r), folded)}
    onclick={() => setRowCollapsed(r, !folded)}
  >
    <ChevronDown class="ca-kanban__chev" size={14} aria-hidden="true" />
    {#if r.status}<span class="ca-kanban__dot" style:--ca-kanban-color={r.status} aria-hidden="true"></span>{/if}
    <span class="ca-kanban__rowname">{#if rowHeader}{@render rowHeader(r)}{:else}{r.label}{/if}</span>
    <span class="ca-kanban__count">{rowCount(r)}</span>
  </button>
  {#if folded}
    <!-- The row folds its body, not the picture of it: how many cards sit in each column. -->
    <span class="ca-kanban__minibar" aria-hidden="true">
      {#each boardColumns as c (c.id)}
        {@const n = itemsIn(c, r).length}
        {#if n}<span class="ca-kanban__minicount" style:--ca-kanban-color={c.color}>{c.label} {n}</span>{/if}
      {/each}
    </span>
  {/if}
{/snippet}
  {#if mobile && tucked.length}
    <div class="ca-kanban__strip">
      {@render tablist()}
      <button
        type="button"
        class="ca-kanban__tab ca-kanban__stages-more"
        aria-label={t().kanban.moreStages(tucked.length)}
        aria-haspopup="dialog"
        onclick={() => openSheet()}
      >+{tucked.length}</button>
    </div>
  {:else if mobile}
    {@render tablist()}
  {/if}

  {#if arrowPrev}
    <span class="ca-kanban__nav ca-kanban__nav--prev">
      <IconButton size="sm" tone="neutral" aria-label={t().kanban.previousStages} onclick={() => scrollStages(-1)}>
        <ChevronLeft aria-hidden="true" />
      </IconButton>
    </span>
  {/if}

  <!-- Delegated arrow keys for the focusable card bodies inside; the board itself is not a control. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div bind:this={board} class="ca-kanban__board" data-dragging={dnd.active !== null ? '' : undefined} {@attach pan} {@attach dnd.scroller(() => ({ axis: 'x', edge: autoScroll ? autoScroll.edge : undefined, speed: autoScroll ? autoScroll.speed : undefined, disabled: autoScroll === false || (mobile && !swipeStages), exclusive: autoScroll === false }))} {@attach dnd.scroller(() => ({ axis: 'y', edge: autoScroll ? autoScroll.edge : undefined, speed: autoScroll ? autoScroll.speed : undefined, disabled: autoScroll === false || !(rowsOn && !mobile), exclusive: autoScroll === false }))} {@attach (node) => (swipe && shownKey ? trackSync(node) : undefined)} onscroll={measureFade} onkeydown={onBoardKeydown} onclick={onBoardClick}>
    {#if rowsOn && !mobile}
      <div class="ca-kanban__grid" role="table" aria-label={t().kanban.rows} style:--ca-kanban-tracks={tracks}>
        <div class="ca-kanban__colheads" role="row">
          {#each boardColumns as c (c.id)}
            {@const folded = isCollapsed(c)}
            <div class="ca-kanban__colhead" role="columnheader" data-kanban-column={c.id} data-collapsed={folded ? '' : undefined} style:--ca-kanban-color={c.color}>
              {@render head(c, folded)}
            </div>
          {/each}
        </div>
        {#each visibleRows as r (r.id)}
          {@const rfolded = rowFolded(r)}
          <div class="ca-kanban__row" role="rowgroup" data-kanban-row={r.id} data-folded={rfolded ? '' : undefined}>
            <div class="ca-kanban__rowhead" role="row">
              <div class="ca-kanban__rowhead-in" role="rowheader" style:--ca-kanban-color={r.status}>
                {@render rowhead(r, rfolded)}
              </div>
            </div>
            <div class="ca-kanban__cells" role="row" hidden={rfolded}>
              {#each boardColumns as c (c.id)}
                {@const folded = isCollapsed(c)}
                <div class="ca-kanban__cell" role="cell" data-collapsed={folded ? '' : undefined} style:--ca-kanban-color={c.color}>
                  {@render list(c, r, folded)}
                </div>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    {:else}
    {#each boardColumns as c (c.id)}
      {@const folded = isCollapsed(c)}
      <section
        class="ca-kanban__col"
        data-kanban-column={c.id}
        data-collapsed={folded ? '' : undefined}
        id={mobile ? `${uid}-panel-${c.id}` : undefined}
        role={mobile ? 'tabpanel' : undefined}
        aria-labelledby={mobile ? `${uid}-tab-${c.id}` : folded ? `${uid}-strip-${c.id}` : `${uid}-h-${c.id}`}
        aria-busy={c.loading || c.loadingMore ? 'true' : undefined}
        hidden={mobile && !swipeStages && c.id !== current?.id}
        style:--ca-kanban-color={c.color}
      >
        {#if !mobile}
          {@render head(c, folded)}
        {:else if summary}
          <div class="ca-kanban__summary ca-kanban__summary--row">{@render summary(c)}</div>
        {/if}

        {#if rowsOn}
          <!-- Phone: each row is a collapsible group inside the active column. -->
          {#each visibleRows as r (r.id)}
            {@const rfolded = rowFolded(r)}
            <div class="ca-kanban__group" role="group" aria-label={r.label}>
              <button type="button" class="ca-kanban__grouphead" aria-expanded={!rfolded} aria-label={t().kanban.row(r.label, itemsIn(c, r).length, rfolded)} onclick={() => setRowCollapsed(r, !rfolded)}>
                <ChevronDown class="ca-kanban__chev" size={14} aria-hidden="true" />
                <span class="ca-kanban__rowname">{r.label}</span>
                <span class="ca-kanban__count">{itemsIn(c, r).length}</span>
              </button>
              {#if !rfolded}{@render list(c, r, false)}{/if}
            </div>
          {/each}
        {:else}
          {@render list(c, undefined, folded)}
        {/if}

        {#if c.hasMore && !c.loading && !folded}
          <button type="button" class="ca-kanban__more" disabled={c.loadingMore} onclick={() => loadMore(c)}>
            {c.loadingMore ? t().kanban.loadingMore : t().kanban.loadMore(Math.max(0, total(c) - itemsIn(c).length))}
          </button>
        {/if}
      </section>
    {/each}
    {/if}

    {#if offBoard.length}
      <div class="ca-kanban__hidden" role="group" aria-label={t().kanban.hiddenColumns}>
        <span class="ca-kanban__hidden-title" aria-hidden="true">{t().kanban.hiddenColumns}</span>
        {#each offBoard as c (c.id)}
          <div
            class="ca-kanban__hidden-row"
            data-kanban-hidden={c.id}
            style:--ca-kanban-color={c.color}
            {@attach dnd.sortable(() => ({
              id: c.id,
              group: 'kanban',
              label: c.label,
              drop,
              disabled: !canMove,
              getItems: () => itemsIn(c).map(getId),
              getLabel: cardName,
              onDrop: ondrop,
            }))}
          >
            <button type="button" class="ca-kanban__hidden-btn" aria-label={t().kanban.showColumn(c.label, total(c))} onclick={() => setCollapsed(c, false)}>
              <span class="ca-kanban__dot" aria-hidden="true"></span>
              <span class="ca-kanban__hidden-name">{c.label}</span>
              <span class="ca-kanban__count">{total(c)}</span>
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  {#if arrowNext}
    <span class="ca-kanban__nav ca-kanban__nav--next">
      <IconButton size="sm" tone="neutral" aria-label={t().kanban.nextStages} onclick={() => scrollStages(1)}>
        <ChevronRight aria-hidden="true" />
      </IconButton>
    </span>
  {/if}

  {#if chosen.size}
    <div class="ca-kanban__selbar">
      <span class="ca-kanban__selcount">{t().kanban.selected(chosen.size)}</span>
      <button type="button" class="ca-kanban__selclear" onclick={() => select(new Set())}>{t().kanban.clearSelection}</button>
    </div>
  {/if}

  {#if peek && peekId !== undefined}
    {@const open = byId(peekId)}
    {#if open}
      <div
        class="ca-kanban__peek"
        role="dialog"
        aria-modal="false"
        aria-label={t().kanban.peek(cardName(peekId))}
        style:left="{peekAt.left}px"
        style:top="{peekAt.top}px"
      >
        {@render peek(open.card)}
      </div>
    {/if}
  {/if}

  {#if mobile}
    <Sheet bind:open={sheetOpen} title={sheetCard !== undefined ? t().kanban.moveToLabel : t().kanban.stages}>
      <ul class="ca-kanban__picker">
        {#each sheetCard !== undefined ? columns : tucked as o (o.id)}
          {@const here = sheetCard !== undefined && byId(sheetCard)?.column.id === o.id}
          <li>
            <button type="button" class="ca-kanban__pick" disabled={here} aria-current={here ? 'true' : undefined} onclick={() => pick(o)}>
              <span class="ca-kanban__dot" style:--ca-kanban-color={o.color} aria-hidden="true"></span>
              <span class="ca-kanban__tab-label">{o.label}</span>
              <span class="ca-kanban__count">{total(o)}</span>
            </button>
          </li>
        {/each}
      </ul>
    </Sheet>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-kanban {
    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    min-height: 0;
    width: 100%;
    max-width: 100%;
    height: 100%;
    /* The columns scroll inside the board: they must never feed their width into a flex/grid parent's
       intrinsic size (an auto-width wrapper would otherwise widen the page). The board fills the width
       its parent gives it. In a shrink-to-fit parent (a flex item with no width) containment makes the
       intrinsic width 0, so it gets one column of floor; a narrower parent still shrinks it. */
    contain: inline-size;
    contain-intrinsic-inline-size: 15rem;
  }

  /* ── Board: horizontal scroller with an edge fade only where content is hidden ── */
  .ca-kanban__board {
    display: flex;
    flex: 1;
    gap: var(--ca-kanban-gap, var(--ca-space-3));
    min-height: 0;
    padding: var(--ca-space-1);
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scroll-padding-inline: var(--ca-space-3);
    cursor: grab;
  }
  .ca-kanban__board[data-panning] { cursor: grabbing; user-select: none; }
  .ca-kanban--fade[data-fade='end'] .ca-kanban__board {
    -webkit-mask-image: linear-gradient(to right, #000 calc(100% - var(--ca-space-8)), transparent);
    mask-image: linear-gradient(to right, #000 calc(100% - var(--ca-space-8)), transparent);
  }
  .ca-kanban--fade[data-fade='start'] .ca-kanban__board {
    -webkit-mask-image: linear-gradient(to left, #000 calc(100% - var(--ca-space-8)), transparent);
    mask-image: linear-gradient(to left, #000 calc(100% - var(--ca-space-8)), transparent);
  }
  .ca-kanban--fade[data-fade='both'] .ca-kanban__board {
    -webkit-mask-image: linear-gradient(to right, transparent, #000 var(--ca-space-8), #000 calc(100% - var(--ca-space-8)), transparent);
    mask-image: linear-gradient(to right, transparent, #000 var(--ca-space-8), #000 calc(100% - var(--ca-space-8)), transparent);
  }

  /* Stage arrows: over the fade of the edge that has hidden columns, level with the column titles. */
  .ca-kanban__nav {
    position: absolute;
    z-index: var(--ca-z-sticky);
    inset-block-start: var(--ca-space-1);
    display: flex;
  }
  .ca-kanban__nav--prev { inset-inline-start: var(--ca-space-1); }
  .ca-kanban__nav--next { inset-inline-end: var(--ca-space-1); }

  /* ── Column ── */
  .ca-kanban__col {
    --ca-kanban-color: var(--ca-outline-strong);
    display: flex;
    flex: none;
    flex-direction: column;
    width: var(--ca-kanban-col-width, clamp(15rem, 22vw, 20rem));
    min-height: 0;
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-surface-sunken, var(--ca-surface-base));
    cursor: auto;
  }
  .ca-kanban__col[hidden] { display: none; }
  /* Flat: no column panel, the cards sit straight on the page. */
  .ca-kanban--flat .ca-kanban__col { border-color: transparent; border-width: 0; background: transparent; border-radius: 0; }

  /* ── Collapsed column: a strip with the name and the count; it opens while a card is dragged ── */
  .ca-kanban__col[data-collapsed] {
    position: relative;
    width: var(--ca-kanban-strip-width, var(--ca-space-8));
    overflow: hidden;
    transition: width var(--ca-paint-fast) var(--ca-ease-standard);
  }
  /* Neighbouring strips touch (one hairline between them), so many empty stages stay narrow. */
  .ca-kanban__col[data-collapsed] + .ca-kanban__col[data-collapsed] {
    margin-inline-start: calc(-1 * var(--ca-kanban-gap, var(--ca-space-3)));
    border-inline-start-width: 0;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }
  .ca-kanban__board[data-dragging] .ca-kanban__col[data-collapsed] { width: var(--ca-kanban-strip-open, 10rem); }
  .ca-kanban__fold {
    --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    all: unset;
    box-sizing: border-box;
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: var(--ca-space-2);
    min-height: 0;
    padding: var(--ca-space-3) 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-label);
    cursor: pointer;
  }
  .ca-kanban__fold:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  .ca-kanban__fold .ca-kanban__count { order: -1; }
  .ca-kanban__fold-name {
    min-height: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    writing-mode: vertical-rl;
    font-weight: var(--ca-font-weight-semibold);
  }
  .ca-kanban__board[data-dragging] .ca-kanban__fold { align-items: flex-start; padding-inline: var(--ca-space-3); }
  .ca-kanban__board[data-dragging] .ca-kanban__fold-name { writing-mode: horizontal-tb; }
  .ca-kanban__fold-drop { color: var(--ca-text-hint); font-size: var(--ca-font-size-caption); }
  /* The list of a strip only takes the drop: it covers the strip and lets presses through to the button. */
  .ca-kanban__col[data-collapsed] .ca-kanban__list {
    position: absolute;
    inset: 0;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    pointer-events: none;
  }
  @media (pointer: coarse) {
    .ca-kanban__col[data-collapsed] { width: var(--ca-touch-target); }
  }

  /* ── Column header extras: status, count over limit, "+" and "…" ── */
  .ca-kanban__status { display: inline-flex; flex: none; width: calc(var(--ca-space-unit) * 3.5); height: calc(var(--ca-space-unit) * 3.5); color: var(--ca-kanban-color); }
  .ca-kanban__count[data-over-limit] { color: var(--ca-semantic-error); }
  .ca-kanban__count--toggle { all: unset; box-sizing: border-box; cursor: pointer; border-radius: var(--ca-radius-sm); --ca-focus-offset: 2px; }
  .ca-kanban__count--toggle:hover { color: var(--ca-text-primary); }
  .ca-kanban__hbtn {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--ca-space-6);
    height: var(--ca-space-6);
    border-radius: var(--ca-radius-pill);
    color: var(--ca-text-secondary);
    cursor: pointer;
    --ca-focus-offset: 2px;
  }
  .ca-kanban__hbtn:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  @media (pointer: coarse) {
    .ca-kanban__hbtn { width: var(--ca-touch-target); height: var(--ca-touch-target); }
  }

  /* ── Selection: touch checkbox, action bar, peek ── */
  .ca-kanban__select {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    align-self: stretch;
    width: var(--ca-touch-target);
    min-height: var(--ca-touch-target);
    cursor: pointer;
    --ca-focus-offset: -2px;
  }
  .ca-kanban__check {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--ca-space-5);
    height: var(--ca-space-5);
    border: var(--ca-border-width-focus) solid var(--ca-outline-strong);
    border-radius: var(--ca-radius-sm);
    color: var(--ca-brand-contrast);
  }
  .ca-kanban__select[aria-pressed='true'] .ca-kanban__check { border-color: var(--ca-brand-fill); background: var(--ca-brand-fill); }
  .ca-kanban__selbar {
    position: absolute;
    inset-inline: 0;
    inset-block-end: var(--ca-space-3);
    z-index: var(--ca-z-sticky);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--ca-space-3);
    width: fit-content;
    margin-inline: auto;
    padding: var(--ca-space-1) var(--ca-space-3);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-raised);
    box-shadow: 0 0 0 1px var(--ca-outline-default);
    color: var(--ca-text-primary);
    font-size: var(--ca-font-size-label);
  }
  .ca-kanban__selclear {
    all: unset;
    box-sizing: border-box;
    padding: var(--ca-space-1) var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    color: var(--ca-text-secondary);
    cursor: pointer;
    --ca-focus-offset: 2px;
  }
  .ca-kanban__selclear:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  @media (pointer: coarse) {
    .ca-kanban__selclear { min-height: var(--ca-touch-target); display: inline-flex; align-items: center; }
  }
  .ca-kanban__peek {
    position: fixed;
    z-index: var(--ca-z-dropdown);
    width: min(20rem, calc(100vw - var(--ca-space-4)));
    max-height: 50vh;
    overflow: auto;
    padding: var(--ca-space-3);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-surface-raised);
    box-shadow: var(--ca-shadow-lg), 0 0 0 1px var(--ca-outline-default);
    color: var(--ca-text-primary);
  }

  /* ── Rows (swimlanes): one grid, one sideways scroll; column heads stick to the top, row heads under
        them, and the label of a row head to the left ── */
  .ca-kanban--rows .ca-kanban__board {
    display: block;
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0;
    scroll-padding-top: calc(var(--ca-kanban-head-h, var(--ca-space-10)) + var(--ca-space-8));
  }
  .ca-kanban__grid {
    --ca-kanban-fold-track: var(--ca-kanban-strip-width, var(--ca-space-8));
    --ca-kanban-sticky-bg: var(--ca-surface-base);
    display: flex;
    flex-direction: column;
    width: max-content;
    min-width: 100%;
    cursor: auto;
  }
  .ca-kanban__board[data-dragging] .ca-kanban__grid { --ca-kanban-fold-track: var(--ca-kanban-strip-open, 10rem); }
  .ca-kanban__colheads,
  .ca-kanban__cells {
    display: grid;
    grid-template-columns: var(--ca-kanban-tracks);
    column-gap: var(--ca-kanban-gap, var(--ca-space-3));
    padding-inline: var(--ca-space-1);
  }
  .ca-kanban__colheads {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
    height: var(--ca-kanban-head-h, var(--ca-space-10));
    background: var(--ca-kanban-sticky-bg);
  }
  .ca-kanban__colhead { display: flex; min-width: 0; }
  .ca-kanban__colhead .ca-kanban__head { flex: 1; min-width: 0; min-height: 0; }
  /* A folded column is a track of strip width: in its head only the count shows, the name once a card is dragged. */
  .ca-kanban__colhead[data-collapsed] .ca-kanban__fold { flex-direction: row; align-items: center; justify-content: center; padding: 0; min-width: 0; width: 100%; }
  .ca-kanban__colhead[data-collapsed] .ca-kanban__fold-name { display: none; }
  .ca-kanban__board[data-dragging] .ca-kanban__colhead[data-collapsed] .ca-kanban__fold-name { display: inline; writing-mode: horizontal-tb; }
  .ca-kanban__board[data-dragging] .ca-kanban__colhead[data-collapsed] .ca-kanban__fold-drop { display: none; }
  .ca-kanban__row { display: flex; flex-direction: column; }
  .ca-kanban__rowhead {
    position: sticky;
    inset-block-start: var(--ca-kanban-head-h, var(--ca-space-10));
    z-index: 2;
    display: flex;
    align-items: center;
    height: var(--ca-space-8);
    padding-inline: var(--ca-space-1);
    background: var(--ca-kanban-sticky-bg);
    box-shadow: inset 0 calc(-1 * var(--ca-border-width)) 0 var(--ca-outline-subtle);
  }
  .ca-kanban__rowhead-in {
    position: sticky;
    inset-inline-start: var(--ca-space-1);
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-3);
    min-width: 0;
    max-width: calc(100vw - var(--ca-space-8));
  }
  .ca-kanban__rowbtn,
  .ca-kanban__grouphead {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    min-height: var(--ca-space-7);
    padding-inline: var(--ca-space-2);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-primary);
    font-size: var(--ca-font-size-label);
    font-weight: var(--ca-font-weight-medium);
    cursor: pointer;
    --ca-focus-offset: 2px;
  }
  .ca-kanban__rowbtn:hover,
  .ca-kanban__grouphead:hover { background: var(--ca-action-hover); }
  .ca-kanban__rowbtn :global(.ca-kanban__chev),
  .ca-kanban__grouphead :global(.ca-kanban__chev) { transition: transform var(--ca-paint-fast) var(--ca-ease-standard); color: var(--ca-text-secondary); }
  .ca-kanban__rowbtn[aria-expanded='false'] :global(.ca-kanban__chev),
  .ca-kanban__grouphead[aria-expanded='false'] :global(.ca-kanban__chev) { transform: rotate(-90deg); }
  .ca-kanban__rowname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ca-kanban__minibar { display: inline-flex; gap: var(--ca-space-3); color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ca-kanban__minicount::before { content: ''; display: inline-block; width: var(--ca-space-2); height: var(--ca-space-2); margin-inline-end: var(--ca-space-1); border-radius: var(--ca-radius-pill); background: var(--ca-kanban-color, var(--ca-outline-strong)); }
  .ca-kanban__cells[hidden] { display: none; }
  .ca-kanban__cell { position: relative; min-width: 0; padding-block: var(--ca-space-1); cursor: auto; }
  .ca-kanban--rows .ca-kanban__list { flex: none; min-height: var(--ca-space-12); overflow: visible; }
  .ca-kanban__cell[data-collapsed] .ca-kanban__list { position: absolute; inset: 0; min-height: 0; padding: 0; overflow: hidden; pointer-events: none; }
  /* Phone: a row is a group inside the active column. */
  .ca-kanban__group { display: flex; flex-direction: column; }
  .ca-kanban__grouphead { align-self: flex-start; min-height: var(--ca-touch-target); }
  .ca-kanban__group .ca-kanban__list { min-height: var(--ca-space-12); }

  /* ── Hidden columns panel (emptyColumns="hide"): one row per column, each a drop target ── */
  .ca-kanban__hidden {
    position: sticky;
    inset-inline-end: 0;
    display: flex;
    flex: none;
    flex-direction: column;
    align-self: flex-start;
    gap: var(--ca-space-1);
    width: var(--ca-kanban-hidden-width, 14rem);
    margin-inline-start: auto;
    padding: var(--ca-space-2);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-surface-sunken, var(--ca-surface-base));
    cursor: auto;
  }
  .ca-kanban__hidden-title { padding: var(--ca-space-1) var(--ca-space-2); color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
  .ca-kanban__hidden-row { border-radius: var(--ca-radius-md); background: var(--ca-surface-raised); }
  .ca-kanban__hidden-row[data-dnd-over] { outline: 2px dashed var(--ca-brand-fill); outline-offset: calc(-1 * var(--ca-space-1)); background: var(--ca-action-hover); }
  .ca-kanban__hidden-btn {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    width: 100%;
    min-height: var(--ca-touch-target);
    padding: 0 var(--ca-space-3);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-primary);
    font-size: var(--ca-font-size-label);
    cursor: pointer;
    --ca-focus-offset: -2px;
  }
  .ca-kanban__hidden-btn:hover { background: var(--ca-action-hover); }
  .ca-kanban__hidden-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* Quiet: no column box, the cards are the only surface; the ring replaces the border. */
  .ca-kanban--quiet .ca-kanban__board { gap: var(--ca-kanban-gap, 0); }
  .ca-kanban--quiet .ca-kanban__col { padding-inline: var(--ca-kanban-col-pad, var(--ca-space-2)); }
  .ca-kanban--quiet .ca-kanban__head { min-height: var(--ca-kanban-head-h, var(--ca-space-10)); padding-inline: var(--ca-space-1); }
  .ca-kanban--quiet .ca-kanban__title { font-weight: var(--ca-font-weight-medium); }
  .ca-kanban--quiet .ca-kanban__count { font-size: var(--ca-font-size-label); font-weight: var(--ca-kanban-text-weight, 450); }
  .ca-kanban--quiet .ca-kanban__card {
    border-width: 0;
    background: var(--ca-kanban-card-bg, var(--ca-surface-raised));
    box-shadow: var(--ca-kanban-card-ring, var(--ca-ring-hairline));
    transition: background-color var(--ca-paint-fast) var(--ca-ease-standard);
  }
  .ca-kanban--quiet .ca-kanban__card:hover {
    background: var(--ca-kanban-card-bg-hover, color-mix(in oklab, var(--ca-kanban-card-bg, var(--ca-surface-raised)), var(--ca-text-primary) 5%));
  }
  .ca-kanban--quiet .ca-kanban__card[data-selected] { background: var(--ca-action-selected); box-shadow: inset 0 0 0 2px var(--ca-brand-fill); }
  .ca-kanban--quiet .ca-kanban__body {
    font-size: var(--ca-font-size-label);
    font-weight: var(--ca-kanban-text-weight, 450);
    cursor: default;
  }
  .ca-kanban--quiet .ca-kanban__grip { cursor: grab; }

  /* Density: padding 8/12 to 6/10, a tighter list and chips; touch keeps its 44px target. */
  .ca-kanban { --ca-kanban-chip-h: var(--ca-space-6); }
  .ca-kanban--tight { --ca-kanban-chip-h: calc(var(--ca-space-unit) * 4.5); }
  .ca-kanban--tight :global(.ca-card-meta) { line-height: var(--ca-line-height-tight); }
  .ca-kanban--tight .ca-kanban__list { gap: var(--ca-space-1); }
  .ca-kanban--tight .ca-kanban__body { min-height: 0; padding: calc(var(--ca-space-unit) * 1.5) calc(var(--ca-space-unit) * 2.5); }

  @media (pointer: coarse) {
    .ca-kanban--tight .ca-kanban__body { min-height: var(--ca-touch-target); }
  }

  /* "Move to…" on hover: published on the card so a card snippet can pad its title row too. */
  .ca-kanban__card { --ca-kanban-move-size: var(--ca-touch-target); --ca-kanban-move-gutter: 0px; }
  @media (hover: hover) and (pointer: fine) {
    .ca-kanban--move-hover .ca-kanban__card {
      --ca-kanban-move-size: var(--ca-space-7);
      --ca-kanban-move-gutter: calc(var(--ca-kanban-move-size) + var(--ca-space-2));
    }
    .ca-kanban--move-hover .ca-kanban__body {
      padding-inline-end: max(var(--ca-space-3), var(--ca-kanban-move-gutter));
      overflow-wrap: anywhere;
    }
    .ca-kanban--move-hover .ca-kanban__move {
      position: absolute;
      inset-block-start: var(--ca-space-1);
      inset-inline-end: var(--ca-space-1);
      min-height: 0;
      opacity: 0;
      transition: opacity var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-kanban--move-hover .ca-kanban__card:hover .ca-kanban__move,
    .ca-kanban--move-hover .ca-kanban__card:focus-within .ca-kanban__move,
    .ca-kanban--move-hover .ca-kanban__move[aria-expanded='true'] { opacity: 1; }
  }
  /* Bare cards: the card snippet draws its own box. */
  .ca-kanban--bare .ca-kanban__card { border-width: 0; background: transparent; border-radius: 0; }
  .ca-kanban__head {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    flex: none;
    min-height: var(--ca-space-10);
    padding: 0 var(--ca-space-3);
  }
  .ca-kanban__rail {
    align-self: stretch;
    width: var(--ca-space-1);
    margin-block: var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-kanban-color);
  }
  .ca-kanban__title {
    margin: 0;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ca-font-size-label);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-text-primary);
  }
  .ca-kanban__count {
    font-size: var(--ca-font-size-caption);
    font-variant-numeric: tabular-nums;
    color: var(--ca-text-secondary);
  }

  .ca-kanban__summary {
    flex: none;
    max-width: 60%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ca-font-size-caption);
    font-variant-numeric: tabular-nums;
    color: var(--ca-text-secondary);
  }
  .ca-kanban__summary--row {
    max-width: none;
    padding: var(--ca-space-2) var(--ca-space-3) 0;
  }

  /* ── Card list: scrolls on its own ── */
  .ca-kanban__list {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--ca-space-2);
    min-height: var(--ca-space-16);
    margin: 0;
    padding: var(--ca-space-2);
    overflow-y: auto;
    overscroll-behavior-y: contain;
    scrollbar-gutter: stable;
    list-style: none;
    border-radius: var(--ca-radius-md);
  }
  /* A card under the pointer or held: the fixed clone keeps full opacity and the card's own ring, no extra shadow. */
  .ca-kanban__card.ca-dnd-overlay { position: fixed; opacity: 1; box-shadow: 0 0 0 1px var(--ca-outline-strong); }
  .ca-kanban__card[data-selected] { background: var(--ca-action-selected); box-shadow: inset 0 0 0 2px var(--ca-brand-fill); }
  .ca-kanban__list[data-dnd-over] {
    outline: 2px dashed var(--ca-brand-fill);
    outline-offset: calc(-1 * var(--ca-space-1));
    background: var(--ca-action-hover);
  }
  .ca-kanban__card {
    position: relative;
    display: flex;
    align-items: flex-start;
    flex: none;
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-radius: var(--ca-radius-md);
    background: var(--ca-surface-raised);
  }
  .ca-kanban__body {
    flex: 1;
    min-width: 0;
    min-height: var(--ca-touch-target);
    padding: var(--ca-space-2) var(--ca-space-3);
    border-radius: var(--ca-radius-md);
    cursor: grab;
  }
  a.ca-kanban__body { display: block; color: inherit; text-decoration: none; }
  /* Grip: starts a drag at once on touch; it can never scroll or swipe, hence touch-action: none. */
  .ca-kanban__grip {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    align-self: stretch;
    width: var(--ca-touch-target);
    min-height: var(--ca-touch-target);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-hint);
    cursor: grab;
    touch-action: none;
  }
  .ca-kanban__grip:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  .ca-kanban__move {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--ca-kanban-move-size, var(--ca-touch-target));
    height: var(--ca-kanban-move-size, auto);
    min-height: var(--ca-touch-target);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-secondary);
    cursor: pointer;
  }
  .ca-kanban__move:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  .ca-kanban__empty {
    display: grid;
    place-items: center;
    min-height: var(--ca-space-12);
    padding: var(--ca-space-3);
    color: var(--ca-text-hint);
    font-size: var(--ca-font-size-caption);
    text-align: center;
  }
  .ca-kanban__skeleton {
    flex: none;
    height: var(--ca-space-16);
    border-radius: var(--ca-radius-md);
    background: var(--ca-action-hover);
    animation: ca-skeleton-pulse var(--ca-duration-loop) var(--ca-ease-standard) infinite;
  }
  .ca-kanban__more {
    all: unset;
    box-sizing: border-box;
    flex: none;
    margin: 0 var(--ca-space-2) var(--ca-space-2);
    min-height: var(--ca-touch-target);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-label);
    cursor: pointer;
  }
  .ca-kanban__more:hover:not(:disabled) { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  .ca-kanban__more:disabled { cursor: progress; color: var(--ca-text-hint); }

  /* ── Mobile: tab strip + one column ── */
  .ca-kanban__tabs {
    display: flex;
    flex: none;
    gap: var(--ca-space-1);
    padding: var(--ca-space-1);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .ca-kanban__tab {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--ca-space-2);
    min-height: var(--ca-touch-target);
    padding: 0 var(--ca-space-3);
    border-radius: var(--ca-radius-pill);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-label);
    cursor: pointer;
  }
  .ca-kanban__tab[aria-selected='true'] { background: var(--ca-action-selected); color: var(--ca-text-primary); }
  .ca-kanban__dot {
    width: var(--ca-space-2);
    height: var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-kanban-color, var(--ca-outline-strong));
  }
  /* The strip with a "+N" for hidden stages beside the tablist (the button is not a tab). */
  .ca-kanban__strip { display: flex; flex: none; align-items: center; gap: var(--ca-space-1); padding-inline-end: var(--ca-space-1); }
  .ca-kanban__strip > .ca-kanban__tabs { flex: 1; min-width: 0; }
  .ca-kanban__stages-more { justify-content: center; min-width: var(--ca-touch-target); }
  .ca-kanban__stages-more:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  /* The stage list of the compact sheet ("Move to…" and "+N"). */
  .ca-kanban__picker { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .ca-kanban__pick {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--ca-space-3);
    width: 100%;
    min-height: var(--ca-touch-target);
    padding: 0 var(--ca-space-3);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-primary);
    cursor: pointer;
  }
  .ca-kanban__pick:hover:not(:disabled) { background: var(--ca-action-hover); }
  /* `all: unset` clears the ring of ca.base: take it back with revert-layer, drawn inside the control so a
     column that scrolls never clips it. */
  .ca-kanban__fold, .ca-kanban__hbtn, .ca-kanban__select, .ca-kanban__selclear, .ca-kanban__grouphead,
  .ca-kanban__hidden-btn, .ca-kanban__grip, .ca-kanban__move, .ca-kanban__more, .ca-kanban__tab, .ca-kanban__pick {
    outline: revert-layer;
    outline-offset: revert-layer;
    --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
  }
  .ca-kanban__count--toggle { outline: revert-layer; outline-offset: revert-layer; }
  .ca-kanban__pick:disabled { color: var(--ca-text-disabled); cursor: default; }
  .ca-kanban__pick .ca-kanban__count { margin-inline-start: auto; color: var(--ca-text-secondary); }
  /* Desktop snap: a swipe on a touch laptop or tablet lands on a column edge. */
  .ca-kanban--snap .ca-kanban__board { scroll-snap-type: x proximity; }
  .ca-kanban--snap .ca-kanban__col { scroll-snap-align: start; }

  .ca-kanban--mobile .ca-kanban__board {
    overflow-x: hidden;
    cursor: auto;
    -webkit-mask-image: none;
    mask-image: none;
  }
  /* An empty stage is as tall as its content, a full one scrolls inside the board (#1064). While a card
     is dragged every stage stretches again, so a drop low on a short empty stage still lands in it. */
  .ca-kanban--mobile .ca-kanban__col { flex: 1; width: auto; min-width: 0; align-self: flex-start; max-height: 100%; }
  .ca-kanban--mobile .ca-kanban__board[data-dragging] .ca-kanban__col { align-self: stretch; }

  /* Swipe track (after the rules above, same specificity): one column per screen, scroll-snapped, and
     the tab strip follows the swipe. */
  .ca-kanban--swipe .ca-kanban__board {
    overflow-x: auto;
    gap: var(--ca-space-2);
    padding: 0;
    scroll-padding-inline: 0;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    overscroll-behavior-x: contain;
  }
  .ca-kanban--swipe .ca-kanban__board::-webkit-scrollbar { display: none; }
  /* The next stage peeks in by --ca-kanban-peek (16px), the sign that the track goes on (#1064). */
  .ca-kanban--swipe .ca-kanban__col {
    flex: 0 0 calc(100% - var(--ca-kanban-peek, var(--ca-space-4)) - var(--ca-space-2));
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }
  /* A drag at the edge scrolls the track by a few px a frame: snapping would pull it back every time. */
  .ca-kanban--swipe .ca-kanban__board[data-dragging],
  .ca-kanban--snap .ca-kanban__board[data-dragging] { scroll-snap-type: none; }

  @media (prefers-reduced-motion: reduce) {
    .ca-kanban__skeleton { animation: none; }
    .ca-kanban__board { scroll-behavior: auto; }
    .ca-kanban__col { transition: none; }
    .ca-kanban__rowbtn :global(.ca-kanban__chev), .ca-kanban__grouphead :global(.ca-kanban__chev) { transition: none; }
  }

  @media (prefers-contrast: more) {
    .ca-kanban--quiet .ca-kanban__card { box-shadow: 0 0 0 1px CanvasText; }
  }

  @media (forced-colors: active) {
    .ca-kanban--quiet .ca-kanban__card { box-shadow: none; border: 1px solid CanvasText; }
    .ca-kanban--quiet .ca-kanban__card[data-selected] { border-color: Highlight; }
    .ca-kanban__col, .ca-kanban__card { border-color: CanvasText; }
    .ca-kanban__rail, .ca-kanban__dot { background: Highlight; forced-color-adjust: none; }
    .ca-kanban__tab[aria-selected='true'] { outline: 2px solid Highlight; }
    .ca-kanban__pick:disabled { color: GrayText; }
    .ca-kanban__list[data-dnd-over], .ca-kanban__hidden-row[data-dnd-over] { outline-color: Highlight; }
    .ca-kanban__card[data-selected] { outline: 2px solid Highlight; }
    .ca-kanban__peek, .ca-kanban__selbar { border: 1px solid CanvasText; }
    .ca-kanban__count[data-over-limit] { color: Highlight; forced-color-adjust: none; }
  }
}
</style>
