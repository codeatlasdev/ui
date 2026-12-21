<script lang="ts" module>
  import type { CellType, CellValue } from './spreadsheet-model.js';

  export interface SpreadsheetColumn {
    /** Key of the value in each row. */
    id: string;
    header: string;
    /** `number` cells are right-aligned and take numbers only (a dot or a decimal comma). Default `text`. */
    type?: CellType;
    /** The column cannot be edited, cleared or pasted into. */
    readonly?: boolean;
    /** How a value shows in the cell (the clipboard and the editor keep the raw value). */
    format?: (value: CellValue) => string;
  }

  /** A row: values by column id. */
  export type SpreadsheetRow = Record<string, CellValue | undefined>;

  /** One cell that changed. `row` is the index in `rows`. */
  export interface SpreadsheetChange {
    row: number;
    column: string;
    value: CellValue;
    previous: CellValue;
  }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick } from 'svelte';
  import { useLocale } from '../../i18n/state.svelte.js';
  import { announce } from '../../utils/announce.js';
  import { tableMessages } from './table-messages.js';
  import {
    boundsOf,
    moveActive,
    nextCell,
    parseTsv,
    parseValue,
    planPaste,
    toTsv,
    type Edit,
    type Pos,
  } from './spreadsheet-model.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    columns: SpreadsheetColumn[];
    rows: readonly SpreadsheetRow[];
    /** The cells one gesture changed (an edit is one, a paste or a clear many). `SpreadsheetGrid` never changes `rows`: apply them. */
    onChange?: (changes: SpreadsheetChange[]) => void;
    /** Accessible name of the grid (required). */
    label: string;
    /** No cell can be edited; the keyboard still moves and copies. */
    readonly?: boolean;
    /** A first column with row numbers (default true). */
    rowNumbers?: boolean;
    class?: string;
  }

  let { columns, rows, onChange, label, readonly = false, rowNumbers = true, class: className = '', ...rest }: Props = $props();
  const locale = useLocale();
  const tm = $derived(tableMessages(locale()));
  const uid = $props.id();

  /** Rows a PageUp or PageDown moves. */
  const PAGE = 10;

  let active = $state<Pos>({ row: 0, col: 0 });
  let anchor = $state<Pos>({ row: 0, col: 0 });
  let editing = $state<{ draft: string; error: string } | null>(null);
  let grid = $state<HTMLElement | null>(null);

  const size = $derived({ rows: rows.length, cols: columns.length });
  const sel = $derived(boundsOf(anchor, active));
  const inSel = (r: number, c: number) => r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1;
  const editable = (c: number) => !readonly && !columns[c]?.readonly;
  const raw = (r: number, c: number): string => String(rows[r]?.[columns[c].id] ?? '');
  const shown = (r: number, c: number): string => {
    const col = columns[c];
    const v = rows[r]?.[col.id] ?? null;
    return col.format ? col.format(v) : String(v ?? '');
  };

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
    const parsed = parseValue(editing.draft, columns[active.col].type ?? 'text');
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

  function inputKey(e: KeyboardEvent) {
    // The grid's own key handling must not see a key the field already used.
    e.stopPropagation();
    if (e.key === 'Enter') {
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

  function clearSelection() {
    const edits: Edit[] = [];
    for (let r = sel.r0; r <= sel.r1; r++)
      for (let c = sel.c0; c <= sel.c1; c++)
        if (editable(c)) edits.push({ row: r, col: c, value: columns[c].type === 'number' ? null : '' });
    const n = emit(edits);
    if (n) announce(tm.cleared(n));
  }

  function keydown(e: KeyboardEvent) {
    if (editing || !rows.length || !columns.length) return;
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

  function posOf(target: EventTarget | null): Pos | null {
    const cell = (target as Element | null)?.closest<HTMLElement>('[data-cell]');
    if (!cell || !grid?.contains(cell)) return null;
    const [row, col] = (cell.dataset.cell as string).split(':').map(Number);
    return { row, col };
  }

  /** Focus that arrives by Tab, a click or a script makes that cell the active one. */
  function focusin(e: FocusEvent) {
    const p = posOf(e.target);
    if (!p || editing || (p.row === active.row && p.col === active.col)) return;
    active = p;
    anchor = p;
  }

  function mousedown(e: MouseEvent) {
    const p = posOf(e.target);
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
    if (posOf(e.target)) startEdit();
  }

  function copy(e: ClipboardEvent) {
    if (editing) return;
    const m: string[][] = [];
    for (let r = sel.r0; r <= sel.r1; r++) {
      const line: string[] = [];
      for (let c = sel.c0; c <= sel.c1; c++) line.push(raw(r, c));
      m.push(line);
    }
    e.clipboardData?.setData('text/plain', toTsv(m));
    e.preventDefault();
  }

  function paste(e: ClipboardEvent) {
    if (editing) return;
    const text = e.clipboardData?.getData('text/plain') ?? '';
    e.preventDefault();
    const matrix = parseTsv(text);
    if (!matrix.length) return;
    const plan = planPaste(
      columns.map((c, i) => ({ type: c.type ?? 'text', readonly: !editable(i) })),
      rows.length,
      sel,
      matrix
    );
    const n = emit(plan.edits);
    announce(tm.pasted(n, plan.skipped));
  }
</script>

<div {...rest} class="ca-spreadsheet {className}">
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <table
    class="ca-spreadsheet__grid"
    role="grid"
    aria-label={label}
    aria-rowcount={rows.length + 1}
    aria-colcount={columns.length + (rowNumbers ? 1 : 0)}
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
    <thead>
      <tr>
        {#if rowNumbers}<th scope="col" class="ca-spreadsheet__corner"><span class="ca-sr-only">{tm.rowHeader}</span></th>{/if}
        {#each columns as c (c.id)}
          <th scope="col" class={{ 'ca-spreadsheet__num': c.type === 'number' }}>{c.header}</th>
        {/each}
      </tr>
    </thead>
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
                <input
                  class="ca-spreadsheet__input"
                  type="text"
                  inputmode={c.type === 'number' ? 'decimal' : undefined}
                  aria-label={tm.cellInput(c.header, r + 1)}
                  aria-invalid={editing.error ? 'true' : undefined}
                  aria-describedby={editing.error ? `${uid}-err` : undefined}
                  bind:value={editing.draft}
                  onkeydown={inputKey}
                  onblur={inputBlur}
                  {@attach (node) => { node.focus(); node.setSelectionRange(node.value.length, node.value.length); }}
                />
                {#if editing.error}<span class="ca-spreadsheet__error" role="alert" id="{uid}-err">{editing.error}</span>{/if}
              {:else}
                {shown(r, ci)}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-spreadsheet {
      min-width: 0;
      overflow: auto;
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-lg);
      background: var(--ca-surface-raised);
    }
    .ca-spreadsheet__grid { border-collapse: separate; border-spacing: 0; width: 100%; font-size: var(--ca-font-size-body2); }
    .ca-spreadsheet__grid th,
    .ca-spreadsheet__grid td {
      padding: 0 var(--ca-space-3);
      height: var(--ca-control-height);
      white-space: nowrap;
      text-align: start;
      border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-inline-end: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    .ca-spreadsheet__grid thead th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--ca-surface-raised);
      color: var(--ca-text-secondary);
      font-weight: var(--ca-font-weight-semibold);
    }
    .ca-spreadsheet__rownum {
      width: 1%;
      color: var(--ca-text-hint);
      font-weight: var(--ca-font-weight-regular);
      font-variant-numeric: tabular-nums;
      text-align: end;
      background: var(--ca-surface-sunken, var(--ca-action-hover));
    }
    .ca-spreadsheet__grid .ca-spreadsheet__num { text-align: end; font-variant-numeric: tabular-nums; }
    .ca-spreadsheet__cell { position: relative; color: var(--ca-text-primary); --ca-focus-offset: calc(-1 * var(--ca-focus-ring-offset)); }
    .ca-spreadsheet__cell--readonly { color: var(--ca-text-secondary); }
    .ca-spreadsheet__cell[aria-selected='true'] { background: var(--ca-action-selected); }
    .ca-spreadsheet__cell[data-active] { box-shadow: inset 0 0 0 var(--ca-border-width-strong, 2px) var(--ca-brand-main); }
    .ca-spreadsheet__input {
      width: 100%;
      min-width: var(--ca-space-24);
      height: 100%;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      text-align: inherit;
    }
    .ca-spreadsheet__error {
      position: absolute;
      inset-inline-start: 0;
      top: 100%;
      z-index: 2;
      padding: var(--ca-space-0-5) var(--ca-space-2);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-surface-raised);
      color: var(--ca-semantic-error);
      font-size: var(--ca-font-size-caption);
      box-shadow: var(--ca-shadow-sm, none);
    }
}
</style>
