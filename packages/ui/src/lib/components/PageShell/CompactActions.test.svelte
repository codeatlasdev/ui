<script lang="ts">
  /** Harness: a compact PageShell whose actions hold a primary one (they can fold into More) or not. */
  import PageShell from './PageShell.svelte';
  let { primary = true, menus = false, maxActions }: { primary?: boolean; menus?: boolean; maxActions?: number } = $props();
</script>

<PageShell title="Deals" count={128} density="compact" {maxActions}>
  {#snippet actions()}
    <button type="button">Export</button>
    <button type="button">Import</button>
    <button type="button" data-priority={primary ? 'primary' : undefined}>New deal</button>
    {#if menus}
      <button type="button">Print</button>
      <button type="button" aria-haspopup="menu">Columns</button>
    {/if}
  {/snippet}
  <p>Rows</p>
</PageShell>
