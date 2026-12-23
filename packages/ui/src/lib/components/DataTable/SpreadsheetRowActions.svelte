<script lang="ts">
  import { ArrowDown, ArrowUp, Star, Trash2 } from '@lucide/svelte';
  import * as shape from './spreadsheet-structure.js';
  import type { SpreadsheetRowMarker, SpreadsheetStructureChange } from './spreadsheet-types.js';
  import type { TableMessages } from './table-messages.js';
  import '../bare-button.css';

  /** The buttons of one row of a `SpreadsheetGrid`. It is a cell of the row, so it takes no attributes. */
  interface Props {
    tm: TableMessages;
    table: () => shape.Table;
    reshape: (kind: SpreadsheetStructureChange['kind'], next: shape.Table, ...focus: string[]) => void;
    row: number;
    marker?: SpreadsheetRowMarker;
    movable: boolean;
    removable: boolean;
  }

  let { tm, table, reshape, row, marker, movable, removable }: Props = $props();
  const marked = $derived(!!marker && !!table().rows[row]?.[marker.key]);

  /** Focus stays on the button pressed, at the row's new place. */
  function move(to: number) {
    const [same, other] = to < row ? ['up', 'down'] : ['down', 'up'];
    reshape('move-row', shape.moveRow(table(), row, to), `[data-act="${same}:${to}"]`, `[data-act="${other}:${to}"]`);
  }
</script>

<td class="ca-spreadsheet__actions">
  {#if movable}
    <button type="button" class="ca-spreadsheet__action ca-x-bare-button" aria-label={tm.rowUp(row + 1)} data-act="up:{row}" disabled={row === 0} onclick={() => move(row - 1)}><ArrowUp size={14} aria-hidden="true" /></button>
    <button type="button" class="ca-spreadsheet__action ca-x-bare-button" aria-label={tm.rowDown(row + 1)} data-act="down:{row}" disabled={row === table().rows.length - 1} onclick={() => move(row + 1)}><ArrowDown size={14} aria-hidden="true" /></button>
  {/if}
  {#if marker}
    <button type="button" class="ca-spreadsheet__action ca-x-bare-button" aria-label={tm.mark(marker.label, row + 1)} title={marker.label} aria-pressed={marked}
      onclick={() => reshape('mark', shape.setRow(table(), row, { [marker.key]: marked ? null : 1 }))}><Star size={14} aria-hidden="true" /></button>
  {/if}
  {#if removable}
    <button type="button" class="ca-spreadsheet__action ca-x-bare-button" aria-label={tm.removeRow(row + 1)} data-act="remove:{row}"
      onclick={() => reshape('remove-row', shape.removeRow(table(), row), `[data-act="remove:${row}"]`, `[data-act="remove:${row - 1}"]`, '.ca-spreadsheet__add')}><Trash2 size={14} aria-hidden="true" /></button>
  {/if}
</td>
