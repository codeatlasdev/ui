<script lang="ts">
  /** Harness: a compact PageShell whose title picks the pipeline it shows. */
  import PageShell from './PageShell.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';

  let pipeline = $state('Sales');
</script>

<PageShell title={pipeline} density="compact">
  {#snippet titleMenu()}
    {#each ['Sales', 'Renewals'] as p (p)}<DropdownMenuItem onclick={() => (pipeline = p)}>{p}</DropdownMenuItem>{/each}
  {/snippet}
  <p>Rows</p>
</PageShell>
