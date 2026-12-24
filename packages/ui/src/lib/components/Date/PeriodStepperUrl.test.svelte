<script lang="ts">
  import { parseDate } from '@internationalized/date';
  import { urlParam } from '../../utils/url-state-codec.js';
  import { useUrlState } from '../../utils/url-state.svelte.js';
  import PeriodStepper from './PeriodStepper.svelte';
  const url = useUrlState({ month: urlParam.date('month') });
</script>

<PeriodStepper
  bind:value={() => (url.values.month ? parseDate(url.values.month) : undefined), (d) => url.set({ month: d?.toString() ?? null })}
/>
