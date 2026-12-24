<script lang="ts" generics="TData extends RowData">
  // The sort of phone cards, which have no header row to press. Internal to DataTable.
  import type { RowData } from '@tanstack/svelte-table';
  import { ChevronDown } from '@lucide/svelte';
  import { dataTable } from '../../i18n/groups/dataTable.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import '../field-ring.css';
  import { columnLabel } from './table-cards.js';
  import type { CaColumn } from './table-hook.svelte.js';
  const t = useMessages(dataTable);

  let { columns, value, onsort }: { columns: CaColumn<TData, unknown>[]; value: string; onsort: (value: string) => void } = $props();
</script>

<label class="ca-datatable__sort">
  <span>{t().dataTable.sortBy}</span>
  <span class="ca-x-sort-pick">
    <select data-ca-field-ring aria-label={t().dataTable.sortBy} {value} onchange={(e) => onsort(e.currentTarget.value)}>
      <option value="">{t().dataTable.sortDefault}</option>
      {#each columns as c (c.id)}
        <option value="{c.id}:asc">{t().dataTable.sortAscending(columnLabel(c))}</option>
        <option value="{c.id}:desc">{t().dataTable.sortDescending(columnLabel(c))}</option>
      {/each}
    </select>
    <ChevronDown size={16} aria-hidden="true" />
  </span>
</label>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable__sort {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
    }
    .ca-x-sort-pick { position: relative; display: flex; flex: 1; min-width: 0; align-items: center; }
    .ca-x-sort-pick :global(svg) { position: absolute; inset-inline-end: var(--ca-space-3); pointer-events: none; }
    /* The floor is 16px under a touch pointer: iOS zooms the page into a smaller field. */
    .ca-datatable__sort select {
      appearance: none;
      flex: 1;
      min-width: 0; min-height: var(--ca-touch-target);
      padding-block: 0;
      padding-inline: var(--ca-space-3) var(--ca-space-8);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      color: var(--ca-text-primary);
      text-overflow: ellipsis;
      font: inherit; font-size: max(var(--ca-input-font-floor), var(--ca-font-size-body2));
    }
}
</style>
