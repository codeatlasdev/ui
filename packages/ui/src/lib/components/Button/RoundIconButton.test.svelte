<script lang="ts">
  /** Harness: a round ghost IconButton that opens something (`aria-expanded`), beside a square one. */
  import IconButton from './IconButton.svelte';
  let { open = false }: { open?: boolean } = $props();
</script>

<IconButton shape="round" variant="ghost" size="sm" aria-label="Filters" aria-expanded={open}>F</IconButton>
<IconButton variant="ghost" size="sm" aria-label="Search" aria-expanded={open}>S</IconButton>
