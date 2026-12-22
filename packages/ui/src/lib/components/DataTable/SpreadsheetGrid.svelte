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
  import { tick, untrack, type Snippet } from 'svelte';
  import { useLocale } from '../../i18n/state.svelte.js';
  import { announce } from '../../utils/announce.js';
  import { tableMessages } from './table-messages.js';
  import {
    boundsOf,
    moveActive,
    nextCell,
    parseTsv,
    parseValue,
    toTsv,
    type Bounds,
    type Edit,
    type Pos,
  } from './spreadsheet-model.js';
  import { planPaste, type SpreadsheetOverflowCell } from './spreadsheet-paste.js';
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
  }

  let { columns, rows, onChange, onpasteoverflow, onselectionchange, headerCell, label, readonly = false, rowNumbers = true, class: className = '', ...rest }: Props = $props();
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

  /** A key, copy or paste from the header belongs to the control there. */
  const fromHeader = (e: Event) => !!(e.target as Element).closest?.('thead');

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
    if (editing || !rows.length || !columns.length || fromHeader(e)) return;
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
    if (p) entered = true;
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
    if (editing || fromHeader(e)) return;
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
    if (editing || fromHeader(e)) return;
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
    if (plan.overflow.length) onpasteoverflow?.(plan.overflow);
    announce(tm.pasted(n, plan.skipped, plan.overflow.length));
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
        {#each columns as c, ci (c.id)}
          <th scope="col" class={{ 'ca-spreadsheet__num': c.type === 'number' }}>{#if headerCell}{@render headerCell(c, ci)}{:else}{c.header}{/if}</th>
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
