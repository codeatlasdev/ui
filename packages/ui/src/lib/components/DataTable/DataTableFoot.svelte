<script lang="ts" generics="TData extends RowData">
  import { FlexRender, type RowData } from '@tanstack/svelte-table';
  import { columnLabel, endClass } from './table-cards.js';
  import type { CaTable } from './table-hook.svelte.js';

  /** The totals of a `DataTable` (columns with a `footer`). A fragment of its table, so it takes no attributes. */
  interface Props {
    table: CaTable<TData>;
    /** Phone cards: a labelled list instead of a `<tfoot>`. */
    cards?: boolean;
    reorder?: boolean;
    selectable?: boolean;
    actions?: boolean;
  }

  let { table, cards = false, reorder = false, selectable = false, actions = false }: Props = $props();
  // One row: the deepest footers, the ones of the columns that hold cells.
  const footers = $derived(table.getFooterGroups()[0]?.headers ?? []);
  const any = $derived(footers.some((f) => f.column.columnDef.footer !== undefined));
</script>

{#if any && cards}
  <dl class="ca-datatable__totals">
    {#each footers as footer (footer.id)}
      {#if footer.column.columnDef.footer !== undefined}
        <div><dt>{columnLabel(footer.column)}</dt><dd><FlexRender {footer} /></dd></div>
      {/if}
    {/each}
  </dl>
{:else if any}
  <tfoot class="ca-datatable__tfoot">
    <tr>
      {#if reorder}<td></td>{/if}
      {#if selectable}<td></td>{/if}
      {#each footers as footer (footer.id)}
        <td class={[footer.column.columnDef.meta?.class, endClass(footer.column.columnDef.meta)]}>
          {#if footer.column.columnDef.footer !== undefined}<FlexRender {footer} />{/if}
        </td>
      {/each}
      {#if actions}<td></td>{/if}
    </tr>
  </tfoot>
{/if}
