<script lang="ts" generics="TData extends RowData">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { numberWriter } from '../../utils/format.js';
  import { dataTable } from '../../i18n/groups/dataTable.js';
  import { ChevronDown, ChevronLeft, ChevronRight } from '@lucide/svelte';
  import '../field-ring.css';
  import type { CaTable } from './table-hook.svelte.js';
  import type { RowData } from '@tanstack/svelte-table';
  const t = useMessages(dataTable), number = numberWriter(useLocale());

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    class?: string;
    table: CaTable<TData>;
    /** `undefined` while the first page loads: the count is left out. */
    total: number | undefined;
    /** Choices of the rows-per-page select (default 10, 20, 50, 100). The current size is always one of them. */
    pageSizes?: number[];
    /** Writes the total, given already formatted for the locale. */
    formatTotal?: (total: string) => string;
  }

  let { class: className = '', table, total, pageSizes = [10, 20, 50, 100], formatTotal, ...rest }: Props = $props();

  const pagination  = $derived(table.atoms.pagination.get());
  const pageCount   = $derived(table.getPageCount());
  const canPrev     = $derived(table.getCanPreviousPage());
  const canNext     = $derived(table.getCanNextPage());

  const sizes = $derived([...new Set([...pageSizes, pagination.pageSize])].sort((a, b) => a - b));
</script>

<div {...rest} class="ca-dt-pagination {className}">
  <!-- Page size -->
  <div class="ca-dt-pagination__size">
    <span class="ca-dt-pagination__label">{t().dataTable.rows}</span>
    <span class="ca-x-dt-pagination-pick">
    <select
      class="ca-dt-pagination__select"
      data-ca-field-ring
      aria-label={t().dataTable.rowsPerPage}
      value={String(pagination.pageSize)}
      onchange={(e) => table.setPageSize(Number((e.target as HTMLSelectElement).value))}
    >
      {#each sizes as size (size)}
        <option value={String(size)}>{number(size)}</option>
      {/each}
    </select>
    <ChevronDown size={12} aria-hidden="true" />
    </span>
  </div>

  <!-- Count + prev/next -->
  <div class="ca-dt-pagination__nav">
    <span class="ca-dt-pagination__count">
      {#if total !== undefined}
        {number(pagination.pageIndex + 1)} / {number(pageCount || 1)}
        &middot;
        {formatTotal ? formatTotal(number(total)) : number(total)}
      {/if}
    </span>
    <button
      class="ca-dt-pagination__btn"
      disabled={!canPrev}
      onclick={() => table.previousPage()}
      title={t().dataTable.previousPage}
      type="button"
      aria-label={t().dataTable.previousPage}
    >
      <ChevronLeft size={14} stroke-width={2} />
    </button>
    <button
      class="ca-dt-pagination__btn"
      disabled={!canNext}
      onclick={() => table.nextPage()}
      title={t().dataTable.nextPage}
      type="button"
      aria-label={t().dataTable.nextPage}
    >
      <ChevronRight size={14} stroke-width={2} />
    </button>
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-dt-pagination {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
    }

    .ca-dt-pagination__size {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1-5);
    }

    .ca-dt-pagination__label {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }

    .ca-x-dt-pagination-pick { position: relative; display: inline-flex; align-items: center; }
    .ca-x-dt-pagination-pick :global(svg) { position: absolute; inset-inline-end: var(--ca-space-1-5); pointer-events: none; color: var(--ca-text-secondary); }
    .ca-dt-pagination__select {
      appearance: none;
      height: var(--ca-datatable-page-size-h, var(--ca-control-height-sm));
      padding: 0 var(--ca-space-6) 0 var(--ca-space-2);
      border-radius: var(--ca-datatable-page-radius, var(--ca-radius-sm));
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-caption);
      cursor: pointer;
      width: var(--ca-datatable-page-size-w, auto);
      background: var(--ca-datatable-page-size-bg, var(--ca-field-bg));
    }

    .ca-dt-pagination__nav {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1-5);
    }

    .ca-dt-pagination__count {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      font-variant-numeric: tabular-nums;
    }

    .ca-dt-pagination__btn {
      width: var(--ca-datatable-page-btn-size, var(--ca-space-7));
      height: var(--ca-datatable-page-btn-size, var(--ca-space-7));
      display: flex;
      align-items: center;
      justify-content: center;
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-datatable-page-radius, var(--ca-radius-sm));
      background: var(--ca-datatable-page-btn-bg, transparent);
      cursor: pointer;
      color: var(--ca-text-secondary);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-dt-pagination__btn:hover:not(:disabled) {
      background: var(--ca-action-hover);
    }

    .ca-dt-pagination__btn:disabled {
      color: var(--ca-text-disabled);
      cursor: default;
    }

    /* iOS Safari zooms into focused fields under 16px: keep them at 16px on touch / small screens. */
    @media (pointer: coarse), (max-width: 899.98px) {
      .ca-dt-pagination__select {
        --ca-zoom-floor: 16px;
        font-size: max(var(--ca-zoom-floor), var(--ca-font-size-body2));
      }
    }
}
</style>
