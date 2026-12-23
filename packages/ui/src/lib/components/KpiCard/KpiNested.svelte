<script lang="ts">
  import { setContext, type Snippet } from 'svelte';
  import { KPI_CONTEXT, type KpiContext } from '../Stat/context.js';

  // A `Stat` in the card's chart or footer keeps the `ca-kpi__*` classes, not the card's link and error.
  let { children }: { children: Snippet } = $props();
  setContext(KPI_CONTEXT, {} satisfies KpiContext);
</script>

{@render children()}
