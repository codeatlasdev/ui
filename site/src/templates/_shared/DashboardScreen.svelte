<script lang="ts">
  // Today at the roastery: what needs a person first, then the roast plan, then the month and its one point.
  import { PageShell } from '@codeatlasdev/ui';
  import { longDay, TODAY } from '../torra/format';
  import MonthSoFar from './dashboard/MonthSoFar.svelte';
  import NeedsYou from './dashboard/NeedsYou.svelte';
  import RoastPlan from './dashboard/RoastPlan.svelte';
  import TrendCard from './dashboard/TrendCard.svelte';

  interface Props {
    base: string;
    user: { name: string };
    products: boolean;
  }
  let { base, user, products }: Props = $props();
</script>

<PageShell title="Good morning, {user.name.split(' ')[0]}" description="{longDay(TODAY)}. Roast day." layout="dashboard" display>
  <div class="board">
    <NeedsYou {base} {products} />
    <RoastPlan />
    <div class="wide"><MonthSoFar {base} /></div>
    <div class="wide"><TrendCard {base} /></div>
  </div>
</PageShell>

<style>
  .board { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ca-space-5); align-items: start; }
  @media (min-width: 1200px) {
    .board { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); }
    .wide { grid-column: 1 / -1; }
  }
</style>
