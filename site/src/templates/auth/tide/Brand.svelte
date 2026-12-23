<script lang="ts">
  import Mark from './Mark.svelte';
</script>

<span class="tide-brand"><Mark />Tide</span>

<style>
  .tide-brand {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    font-family: var(--ca-font-display);
    font-size: var(--ca-font-size-xl);
    font-weight: var(--ca-font-weight-heading);
    letter-spacing: var(--ca-heading-tracking);
    color: var(--ca-text-primary);
  }
</style>
