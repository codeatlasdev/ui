<script lang="ts">
  import { urlParam } from './url-state-codec.js';
  import { useUrlState } from './url-state.svelte.js';

  // #1822: a page loads data from an effect that reads one URL value.
  let { load }: { load: (stage: string) => void } = $props();
  const url = useUrlState({ stage: urlParam.text('stage') });
  $effect(() => load(url.values.stage));
</script>
