<script lang="ts">
  /** Harness: a compact PageShell with filters, one active, and a clear handler that counts its calls. */
  import PageShell from './PageShell.svelte';

  let { cleared = $bindable(0) }: { cleared?: number } = $props();
  let open = $state(true);
</script>

<PageShell
  title="Deals"
  density="compact"
  activeFilters={open ? [{ id: 'open', label: 'Open', onremove: () => (open = false) }] : []}
  onclearfilters={() => {
    open = false;
    cleared++;
  }}
>
  {#snippet filters()}<label><input type="checkbox" bind:checked={open} /> Open only</label>{/snippet}
  <p>Rows</p>
</PageShell>
<output data-testid="cleared">{cleared}</output>
