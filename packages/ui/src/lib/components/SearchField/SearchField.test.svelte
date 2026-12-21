<script lang="ts">
  /** Harness: an expandable search with a `/` shortcut, and another field to type in. */
  import SearchField from './SearchField.svelte';
  let { value = $bindable('') }: { value?: string } = $props();
</script>

<input aria-label="Note" />
<SearchField expandable shortcut="/" bind:value />
<output data-testid="value">{value}</output>
