<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack, type Snippet } from 'svelte';
  import { useLocale } from '../../i18n/state.svelte.js';
  import { announce } from '../../utils/announce.js';
  import { tableMessages } from './table-messages.js';
  import {
    boundsOf,
    cellAt,
    moveActive,
    nextCell,
    parseTsv,
    parseValue,
    writeValue,
    toTsv,
    type Bounds,
    type Edit,
    type Pos,
  } from './spreadsheet-model.js';
  import { planClear, planPaste, selected, type SpreadsheetOverflowCell } from './spreadsheet-paste.js';
  import * as shape from './spreadsheet-structure.js';
  import type { SpreadsheetChange, SpreadsheetColumn, SpreadsheetRow, SpreadsheetRowMarker, SpreadsheetStructureChange } from './spreadsheet-types.js';
  import SpreadsheetRowActions from './SpreadsheetRowActions.svelte';
  import { Plus } from '@lucide/svelte';
  import SpreadsheetHead from './SpreadsheetHead.svelte';
  import SpreadsheetEditor from './SpreadsheetEditor.svelte';
  import '../bare-button.css';
  import './spreadsheet-grid.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'onselectionchange'> {
    columns: SpreadsheetColumn[];
    rows: readonly SpreadsheetRow[];
    /** The cells one gesture changed (an edit is one, a paste or a clear many). `SpreadsheetGrid` never changes `rows`: apply them. */
    onChange?: (changes: SpreadsheetChange[]) => void;
    /** The pasted cells past the last row or column, after `onChange`: grow `rows` or `columns` and apply them. */
    onpasteoverflow?: (cells: SpreadsheetOverflowCell[]) => void;
    /** The selected rows `r0`-`r1` and columns `c0`-`c1`, on each change once the grid was entered. */
    onselectionchange?: (bounds: Bounds) => void;
    /** Replaces a column header's text; it may hold controls, whose keys stay out of the grid. */
    headerCell?: Snippet<[SpreadsheetColumn, number]>;
    /** Accessible name of the grid (required). */
    label: string;
    /** No cell can be edited; the keyboard still moves and copies. */
    readonly?: boolean;
    /** A first column with row numbers (default true). */
    rowNumbers?: boolean;
    class?: string;
    /** Header names are fields. */
    editableHeaders?: boolean;
    /** An "Add row" button; Enter on the last row and a paste past it add rows too. */
    addRows?: boolean;
    /** An "Add column" button; a paste past the last column adds columns too. */
    addColumns?: boolean;
    /** Every row and column has a remove button. */
    removable?: boolean;
    /** Every row has move up and move down buttons. */
    reorderable?: boolean;
    /** A toggle per row, stored as 1 or null in `row[key]`. */
    rowMarker?: SpreadsheetRowMarker;
    /** A header was renamed, or rows or columns changed: assign `columns` and `rows`. Cell edits still come in `onChange`. */
    onStructureChange?: (change: SpreadsheetStructureChange) => void;
  }

  let { columns, rows, onChange, onpasteoverflow, onselectionchange, headerCell, label, readonly = false, rowNumbers = true, class: className = '', editableHeaders = false, addRows = false, addColumns = false, removable = false, reorderable = false, rowMarker, onStructureChange, ...rest }: Props = $props();
  const locale = useLocale();
  const tm = $derived(tableMessages(locale()));
  const uid = $props.id();

  const PAGE = 10; // Rows a PageUp or PageDown moves.

  let active = $state<Pos>({ row: 0, col: 0 });
  let anchor = $state<Pos>({ row: 0, col: 0 });
  let editing = $state<{ draft: string; error: string } | null>(null);
  let grid = $state<HTMLElement | null>(null);

  const size = $derived({ rows: rows.length, cols: columns.length });
  const sel = $derived(boundsOf(anchor, active));
  const inSel = (r: number, c: number) => r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1;
  const editable = (c: number) => !readonly && !columns[c]?.readonly;
  const raw = (r: number, c: number): string => writeValue(rows[r]?.[columns[c].id], locale());
  const shown = (r: number, c: number): string => {
    const col = columns[c];
    const v = rows[r]?.[col.id] ?? null;
    return col.format ? col.format(v) : String(v ?? '');
  };

  let entered = $state(false);
  const selKey = $derived(`${sel.r0}:${sel.r1}:${sel.c0}:${sel.c1}`);
  $effect(() => {
    void selKey;
    if (entered) untrack(() => onselectionchange?.({ ...sel }));
  });

  // Rows or columns the app removed take the selection with them: it moves back inside, keeping the tab stop.
  $effect(() => {
    const { rows: r, cols: c } = size;
    untrack(() => {
      if (!r || !c || (active.row < r && active.col < c && anchor.row < r && anchor.col < c)) return;
      const fit = (p: Pos) => ({ row: Math.min(p.row, r - 1), col: Math.min(p.col, c - 1) });
      active = fit(active);
      anchor = fit(anchor);
    });
  });

  /** A key, copy or paste from the header or a row's buttons belongs to the control there. */
  const fromControl = (e: Event) => !!(e.target as Element).closest?.('thead, .ca-spreadsheet__actions');

  // ── Shape ─────────────────────────────────────────────────────────────────
  // `readonly` takes every way to change the shape with it.
  const rowButtons = $derived(!readonly && (removable || reorderable || !!rowMarker));
  const growRows = $derived(addRows && !readonly), growCols = $derived(addColumns && !readonly);
  const table = (): shape.Table => ({ columns, rows: [...rows] });

  /** Reports the next table, then puts focus on the first of `focus` that exists and is enabled. */
  async function reshape(kind: SpreadsheetStructureChange['kind'], next: shape.Table, ...focus: string[]) {
    editing = null; // A refused value belongs to a cell that may now be another one.
    onStructureChange?.({ kind, columns: next.columns, rows: next.rows });
    announce(tm.shape(next.rows.length, next.columns.length));
    await tick();
    for (const selector of focus) {
      const el = grid?.parentElement?.querySelector<HTMLElement>(`${selector}:not(:disabled)`);
      if (el) return el.focus();
    }
  }

  async function focusCell(p: Pos) {
    await tick();
    grid?.querySelector<HTMLElement>(`[data-cell="${p.row}:${p.col}"]`)?.focus();
  }

  function go(p: Pos, extend = false) {
    active = p;
    if (!extend) anchor = p;
    void focusCell(p);
  }

  function emit(edits: Edit[]): number {
    const changes: SpreadsheetChange[] = [];
    for (const e of edits) {
      const column = columns[e.col].id;
      const previous = rows[e.row]?.[column] ?? null;
      if (String(previous ?? '') !== String(e.value ?? '')) changes.push({ row: e.row, column, value: e.value, previous });
    }
    if (changes.length) onChange?.(changes);
    return changes.length;
  }

  // ── Editing ───────────────────────────────────────────────────────────────
  function startEdit(draft?: string) {
    if (!editable(active.col) || !rows.length) return;
    anchor = active;
    editing = { draft: draft ?? raw(active.row, active.col), error: '' };
  }

  /** Saves the open edit. `move` is where the active cell goes next; false when the value was refused. */
  function commit(move?: Pos): boolean {
    if (!editing) return true;
    const parsed = parseValue(editing.draft, columns[active.col].type ?? 'text', locale());
    if (!parsed.ok) {
      editing.error = tm.numberRequired;
      return false;
    }
    emit([{ row: active.row, col: active.col, value: parsed.value }]);
    editing = null;
    if (move) go(move);
    else void focusCell(active);
    return true;
  }

  function cancel() {
    editing = null;
    void focusCell(active);
  }

  /** Enter on the last row saves and adds the next one. */
  function enterNewRow() {
    const { row, col } = active;
    const parsed = parseValue(editing!.draft, columns[col].type ?? 'text', locale());
    if (!commit()) return;
    const next = parsed.ok ? shape.setRow(table(), row, { [columns[col].id]: parsed.value }) : table();
    void reshape('add-row', shape.addRow(next), `[data-cell="${row + 1}:${col}"]`);
  }

  function inputKey(e: KeyboardEvent) {
    // The grid's own key handling must not see a key the field already used.
    e.stopPropagation();
    if (e.key === 'Enter' && growRows && !e.shiftKey && active.row === rows.length - 1) {
      e.preventDefault();
      enterNewRow();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commit(moveActive(active, e.shiftKey ? 'ArrowUp' : 'ArrowDown', size));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commit(nextCell(active, size, e.shiftKey));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  }

  /** Leaving the field saves it (a refused value stays open). */
  function inputBlur() {
    if (editing) commit();
  }

  // ── Keyboard, pointer, clipboard ──────────────────────────────────────────
  const NAV = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);

  const specs = () => columns.map((c, i) => ({ type: c.type ?? 'text', readonly: !editable(i) }));

  function clearSelection() {
    const n = emit(planClear(specs(), sel));
    if (n) announce(tm.cleared(n));
  }

  function keydown(e: KeyboardEvent) {
    if (editing || !rows.length || !columns.length || fromControl(e)) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (NAV.has(e.key)) {
      e.preventDefault();
      go(moveActive(active, e.key, size, { ctrl, page: PAGE }), e.shiftKey);
    } else if (e.key === 'Tab') {
      const next = nextCell(active, size, e.shiftKey);
      // Past the last cell (or before the first) Tab leaves the grid, so it never traps the keyboard.
      if (next.row !== active.row || next.col !== active.col) {
        e.preventDefault();
        go(next);
      }
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      startEdit();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      clearSelection();
    } else if (e.key === 'Escape') {
      anchor = active;
    } else if (ctrl && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      anchor = { row: 0, col: 0 };
      active = { row: size.rows - 1, col: size.cols - 1 };
    } else if (e.key.length === 1 && !ctrl && !e.altKey) {
      e.preventDefault();
      startEdit(e.key);
    }
  }

  /** Focus that arrives by Tab, a click or a script makes that cell the active one. */
  function focusin(e: FocusEvent) {
    const p = cellAt(grid, e.target);
    if (p) entered = true;
    if (!p || editing || (p.row === active.row && p.col === active.col)) return;
    active = p;
    anchor = p;
  }

  function mousedown(e: MouseEvent) {
    const p = cellAt(grid, e.target);
    if (!p || (editing && p.row === active.row && p.col === active.col)) return;
    if (editing && !commit()) {
      e.preventDefault();
      return;
    }
    if (e.shiftKey) {
      e.preventDefault();
      go(p, true);
    } else {
      active = p;
      anchor = p;
    }
  }

  function dblclick(e: MouseEvent) {
    if (cellAt(grid, e.target)) startEdit();
  }

  function copy(e: ClipboardEvent) {
    if (editing || fromControl(e)) return;
    e.clipboardData?.setData('text/plain', toTsv(selected(sel, raw)));
    e.preventDefault();
  }

  function paste(e: ClipboardEvent) {
    if (editing || fromControl(e)) return;
    const text = e.clipboardData?.getData('text/plain') ?? '';
    e.preventDefault();
    const matrix = parseTsv(text);
    if (!matrix.length) return;
    const plan = planPaste(specs(), rows.length, sel, matrix, locale());
    const n = emit(plan.edits);
    const grown = shape.grow(table(), plan.edits, plan.overflow, { rows: growRows, columns: growCols, locale: locale() });
    if (grown.left.length) onpasteoverflow?.(grown.left);
    if (grown.grew) void reshape('paste', grown);
    announce(tm.pasted(n + plan.overflow.length - grown.left.length - grown.skipped, plan.skipped + grown.skipped, grown.left.length));
  }
</script>

<div {...rest} class="ca-spreadsheet {className}">
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <table
    class="ca-spreadsheet__grid"
    role="grid"
    aria-label={label}
    aria-rowcount={rows.length + 1}
    aria-colcount={columns.length + (rowNumbers ? 1 : 0) + (rowButtons || growCols ? 1 : 0)}
    aria-multiselectable="true"
    aria-readonly={readonly ? 'true' : undefined}
    bind:this={grid}
    onkeydown={keydown}
    onfocusin={focusin}
    onmousedown={mousedown}
    ondblclick={dblclick}
    oncopy={copy}
    onpaste={paste}
  >
    <SpreadsheetHead {tm} {table} {reshape} {columns} {rowNumbers} {headerCell} {rowButtons}
      editable={editableHeaders && !readonly} addable={growCols} removable={removable && !readonly} />
    <tbody>
      {#each rows as _row, r (r)}
        <tr>
          {#if rowNumbers}<th scope="row" class="ca-spreadsheet__rownum">{r + 1}</th>{/if}
          {#each columns as c, ci (c.id)}
            {@const isActive = active.row === r && active.col === ci}
            <td
              class={['ca-spreadsheet__cell', {
                'ca-spreadsheet__num': c.type === 'number', 'ca-spreadsheet__cell--readonly': !editable(ci),
              }]}
              data-cell="{r}:{ci}"
              data-active={isActive ? '' : undefined}
              tabindex={isActive ? 0 : -1}
              aria-selected={inSel(r, ci) ? 'true' : 'false'}
              aria-readonly={!editable(ci) ? 'true' : undefined}
            >
              {#if isActive && editing}
                <SpreadsheetEditor bind:editing label={tm.cellInput(c.header, r + 1)} numeric={c.type === 'number'} errorId="{uid}-err" onkeydown={inputKey} onblur={inputBlur} />
              {:else}
                {shown(r, ci)}
              {/if}
            </td>
          {/each}
          {#if rowButtons}
            <SpreadsheetRowActions {tm} {table} {reshape} row={r} marker={rowMarker} movable={reorderable} {removable} />
          {:else if growCols}
            <td class="ca-spreadsheet__actions"></td>
          {/if}
        </tr>
      {/each}
    </tbody>
  </table>
  {#if growRows}
    <button type="button" class="ca-spreadsheet__add ca-x-bare-button"
      onclick={() => reshape('add-row', shape.addRow(table()), `[data-cell="${rows.length}:0"]`)}><Plus size={14} aria-hidden="true" />{tm.addRow}</button>
  {/if}
</div>
