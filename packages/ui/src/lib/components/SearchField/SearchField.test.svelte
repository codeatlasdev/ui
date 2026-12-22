<script lang="ts">
  /** Harness: an expandable search with a `/` shortcut, and another field to type in. */
  import CommandPalette from '../CommandPalette/CommandPalette.svelte';
  import SearchField from './SearchField.svelte';
  let { value = $bindable(''), shortcut = '/', palette = false }: { value?: string; shortcut?: string | string[]; palette?: boolean } = $props();
  let paletteOpen = $state(false);
</script>

<input aria-label="Note" />
<SearchField expandable {shortcut} bind:value />
{#if palette}<CommandPalette modules={[]} onNavigate={() => {}} bind:open={paletteOpen} /><output data-testid="palette">{paletteOpen}</output>{/if}
<output data-testid="value">{value}</output>
