<script lang="ts">
  /** Harness for the useDisplayOptions DOM tests: calls the hook at init under `ca:t:view` and hands its state over. */
  import {
    type DisplayOptionsState,
    type UseDisplayOptionsConfig,
    useDisplayOptions,
  } from './display-options.svelte.js';

  type View = { layout: string; compact: boolean };
  let { config, onstate }: {
    config?: UseDisplayOptionsConfig<View>;
    onstate: (state: DisplayOptionsState<View>) => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  onstate(useDisplayOptions<View>('ca:t:view', { layout: 'list', compact: false }, config));
</script>
