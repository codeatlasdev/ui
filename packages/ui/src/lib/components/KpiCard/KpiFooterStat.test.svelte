<script lang="ts">
  import Stat from '../Stat/Stat.svelte';
  import KpiCard from './KpiCard.svelte';
</script>

<KpiCard title="Sent" value={12} hint="" href="/sent" error="Offline">
  {#snippet footer()}<Stat label="Target" value="20" />{/snippet}
</KpiCard>
