<script lang="ts">
  /** An empty value of a `DataTable` cell. A fragment of its cell, so it takes no attributes. */
  let { text, label }: { text: string; label: string } = $props();
</script>

<span class="ca-datatable__empty-value" aria-hidden="true">{text}</span><span class="ca-sr-only">{label}</span>
