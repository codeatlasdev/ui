<script lang="ts">
  import { Inbox, SearchX } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { dataTable } from '../../i18n/groups/dataTable.js';

  /** What a `DataTable` says with no rows. A fragment of the table, so it takes no attributes. */
  interface Props {
    filtered: boolean;
    search: string;
    labels?: { noResults?: string; noResultsSub?: string; clearSearch?: string; noRecords?: string; noRecordsSub?: string; clearFilters?: string };
    onsearchclear: () => void;
    onClearFilters?: () => void;
  }

  let { filtered, search, labels, onsearchclear, onClearFilters }: Props = $props();
  const t = useMessages(dataTable);
</script>

<div class="ca-datatable__no-results-inner">
  <div class="ca-datatable__no-results-icon">
    {#if filtered}
      <SearchX size={20} stroke-width={1.5} />
    {:else}
      <Inbox size={20} stroke-width={1.5} />
    {/if}
  </div>
  <p class="ca-datatable__no-results-title">
    {#if filtered}
      {labels?.noResults ?? t().dataTable.noResults}
    {:else}
      {labels?.noRecords ?? t().dataTable.noRecords}
    {/if}
  </p>
  <p class="ca-datatable__no-results-sub">
    {#if filtered}
      {labels?.noResultsSub ?? t().dataTable.noResultsSub}
    {:else}
      {labels?.noRecordsSub ?? t().dataTable.noRecordsSub}
    {/if}
  </p>
  {#if onClearFilters && filtered}
    <button
      class="ca-datatable__clear"
      onclick={() => { onsearchclear(); onClearFilters(); }}
      type="button"
    >{labels?.clearFilters ?? t().dataTable.clearFilters}</button>
  {:else if search}
    <button
      class="ca-datatable__clear"
      onclick={onsearchclear}
      type="button"
    >{labels?.clearSearch ?? t().dataTable.clearSearch}</button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable__no-results-inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ca-datatable-no-results-gap, var(--ca-space-2));
      padding: var(--ca-datatable-no-results-p, var(--ca-space-12) var(--ca-space-6));
    }
    .ca-datatable__no-results-icon {
      width: var(--ca-datatable-no-results-icon, var(--ca-control-height-lg));
      height: var(--ca-datatable-no-results-icon, var(--ca-control-height-lg));
      border-radius: var(--ca-datatable-no-results-icon-radius, 50%);
      background: var(--ca-datatable-no-results-icon-bg, var(--ca-action-hover));
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--ca-text-hint);
    }
    .ca-datatable__no-results-title {
      font-size: var(--ca-datatable-no-results-title-size, var(--ca-font-size-body1));
      font-family: var(--ca-font-display);
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      margin: 0;
    }

    .ca-datatable__no-results-sub {
      font-size: var(--ca-datatable-no-results-sub-size, var(--ca-font-size-body2));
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
}
</style>
