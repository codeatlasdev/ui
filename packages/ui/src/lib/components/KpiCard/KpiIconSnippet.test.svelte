<script lang="ts">
  import KpiCard from './KpiCard.svelte';
  import EmptyState from '../EmptyState/EmptyState.svelte';
</script>

<!-- #1807: `icon` as a snippet, the form other slots (`actions`, `leading`) use. -->
<KpiCard title="Sent" value={12}>
  {#snippet icon()}<svg data-testid="kpi-icon"></svg>{/snippet}
</KpiCard>
<EmptyState title="No stickers">
  {#snippet icon()}<svg data-testid="empty-icon"></svg>{/snippet}
</EmptyState>
