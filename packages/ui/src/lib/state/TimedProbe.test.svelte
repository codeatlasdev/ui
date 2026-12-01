<script lang="ts">
  import { Debounced, Throttled } from './timed.svelte.js';

  let { ms = 50 }: { ms?: number } = $props();
  let text = $state('');
  // The delay is fixed when a Debounced is made: reading the prop once is the point.
  // svelte-ignore state_referenced_locally
  const wait = ms;
  const slow = new Debounced(() => text, wait);
  const sparse = new Throttled(() => text, wait);
</script>

<input aria-label="text" bind:value={text} />
<p data-testid="debounced">{slow.current}</p>
<p data-testid="throttled">{sparse.current}</p>
<button type="button" onclick={() => slow.set('forced')}>force</button>
<button type="button" onclick={() => slow.cancel()}>cancel</button>
