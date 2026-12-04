<script lang="ts">
  import { untrack } from 'svelte';
  import RangeHistogram from './RangeHistogram.svelte';

  let { values, start: s = 0, end: e, ...rest }: { values: number[]; start?: number; end?: number; [key: string]: unknown } = $props();
  let start = $state(untrack(() => s));
  let end = $state(untrack(() => e));
</script>

<RangeHistogram {values} bind:start bind:end label="Duration" {...rest} />
<output data-testid="bound">{start}-{end}</output>
