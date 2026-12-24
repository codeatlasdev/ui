<script lang="ts">
  // Two questions with their answers in words: which coffees grow, and which cafes slow down.
  import { ChipGroup, PageShell } from '@codeatlasdev/ui';
  import CafeSlowdown from './reports/CafeSlowdown.svelte';
  import CoffeeGrowth from './reports/CoffeeGrowth.svelte';

  const SINCE = [{ value: '0', label: 'July' }, { value: '2', label: 'September' }];
  let since = $state('0');
</script>

<PageShell title="Reports" description="Kilos sold per month, full months to November." layout="dashboard">
  <ChipGroup items={SINCE} bind:value={since} label="Compare November with" size="sm" />
  <CoffeeGrowth from={Number(since)} />
  <CafeSlowdown from={Number(since)} />
</PageShell>
