<script lang="ts">
  import { Plus, X } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import * as shape from './spreadsheet-structure.js';
  import type { SpreadsheetColumn, SpreadsheetStructureChange } from './spreadsheet-types.js';
  import type { TableMessages } from './table-messages.js';
  import '../bare-button.css';

  /** The header row of a `SpreadsheetGrid`. It is the `<thead>` itself, so it takes no attributes. */
  interface Props {
    tm: TableMessages;
    table: () => shape.Table;
    reshape: (kind: SpreadsheetStructureChange['kind'], next: shape.Table, ...focus: string[]) => void;
    columns: SpreadsheetColumn[];
    rowNumbers: boolean;
    headerCell?: Snippet<[SpreadsheetColumn, number]>;
    editable: boolean;
    addable: boolean;
    removable: boolean;
    /** The rows have buttons: the header keeps their column. */
    rowButtons: boolean;
  }

  let { tm, table, reshape, columns, rowNumbers, headerCell, editable, addable, removable, rowButtons }: Props = $props();

  function rename(at: number, header: string) {
    const { rows } = table();
    reshape('header', { columns: columns.with(at, { ...columns[at]!, header }), rows });
  }
</script>

{#snippet title(c: SpreadsheetColumn, ci: number)}
  {#if headerCell}
    {@render headerCell(c, ci)}
  {:else if editable}
    <input class="ca-spreadsheet__input" data-head={ci} aria-label={tm.headerInput(ci + 1)} value={c.header}
      onchange={(e) => rename(ci, e.currentTarget.value)} />
  {:else}
    {c.header}
  {/if}
{/snippet}

<thead>
  <tr>
    {#if rowNumbers}<th scope="col" class="ca-spreadsheet__corner"><span class="ca-sr-only">{tm.rowHeader}</span></th>{/if}
    {#each columns as c, ci (c.id)}
      <th scope="col" class={{ 'ca-spreadsheet__num': c.type === 'number' }}>
        {#if editable || (removable && columns.length > 1)}
          <div class="ca-spreadsheet__head">
            {@render title(c, ci)}
            {#if removable && columns.length > 1}
              <button type="button" class="ca-spreadsheet__action ca-x-bare-button" aria-label={tm.removeColumn(c.header || String(ci + 1))} data-act="col:{ci}"
                onclick={() => reshape('remove-column', shape.removeColumn(table(), ci), `[data-act="col:${ci}"]`, `[data-act="col:${ci - 1}"]`)}><X size={14} aria-hidden="true" /></button>
            {/if}
          </div>
        {:else}
          {@render title(c, ci)}
        {/if}
      </th>
    {/each}
    {#if rowButtons || addable}
      <th scope="col" class="ca-spreadsheet__actions">
        <span class="ca-sr-only">{tm.rowHeader}</span>
        {#if addable}
          <button type="button" class="ca-spreadsheet__action ca-x-bare-button" aria-label={tm.addColumn}
            onclick={() => reshape('add-column', shape.addColumn(table()), `[data-head="${columns.length}"]`)}><Plus size={14} aria-hidden="true" /></button>
        {/if}
      </th>
    {/if}
  </tr>
</thead>
