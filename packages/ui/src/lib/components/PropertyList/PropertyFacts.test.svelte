<script lang="ts">
  import PropertyList from './PropertyList.svelte';
  import PropertyRow from './PropertyRow.svelte';
</script>

<PropertyList aria-label="Balance">
  <PropertyRow label="Overdue" tone="danger" value="$40">
    {#snippet labelEnd()}<button type="button">About overdue</button>{/snippet}
  </PropertyRow>
  <PropertyRow label="Plate" value="ABC-1234" />
</PropertyList>
