<script lang="ts">
  /** Harness: a compact PageShell whose actions hold a primary one (they can fold into More) or not. */
  import PageShell from './PageShell.svelte';
  let { primary = true }: { primary?: boolean } = $props();
</script>

<PageShell title="Deals" count={128} density="compact">
  {#snippet actions()}
    <button type="button">Export</button>
    <button type="button">Import</button>
    <button type="button" data-priority={primary ? 'primary' : undefined}>New deal</button>
  {/snippet}
  <p>Rows</p>
</PageShell>
