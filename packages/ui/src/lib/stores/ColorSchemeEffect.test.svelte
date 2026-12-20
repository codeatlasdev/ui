<script lang="ts">
  import { colorScheme } from './color-scheme.svelte.js';

  // #1880: an app syncs a host's theme into the store from an effect.
  let { run }: { run: () => void } = $props();
  $effect(() => run());
</script>
