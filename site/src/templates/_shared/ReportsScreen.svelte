<script lang="ts">
  // Two questions with their answers in words: which coffees grow, and which cafes slow down.
  import { ChipGroup, PageShell } from '@codeatlasdev/ui';
  import CafeSlowdown from './reports/CafeSlowdown.svelte';
  import CoffeeGrowth from './reports/CoffeeGrowth.svelte';

  const SINCE = [{ value: '0', label: 'April' }, { value: '2', label: 'June' }];
  let since = $state('0');
</script>

<PageShell title="Reports" description="Kilos sold per month, full months to August." layout="dashboard">
  <ChipGroup items={SINCE} bind:value={since} label="Compare August with" size="sm" />
  <CoffeeGrowth from={Number(since)} />
  <CafeSlowdown from={Number(since)} />
</PageShell>
