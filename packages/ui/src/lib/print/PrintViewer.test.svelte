<script lang="ts">
  import PrintViewer from './PrintViewer.svelte';
  import type { ComponentProps } from 'svelte';

  let { open = $bindable(true), ...rest }: Omit<ComponentProps<typeof PrintViewer>, 'panel' | 'document'> = $props();
</script>

<main>
  <p>The app behind</p>
  <PrintViewer bind:open title="Item A" {...rest}>
    {#snippet panel()}<label><input type="checkbox" /> Show totals</label>{/snippet}
    {#snippet document()}<h1>Order 1</h1>{/snippet}
  </PrintViewer>
</main>
