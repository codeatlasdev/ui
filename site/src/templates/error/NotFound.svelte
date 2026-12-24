<script lang="ts">
  import { Button, ErrorPage } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import Frame from './Frame.svelte';

  // Opened from a bookmark there is no page to go back to, so the button is not offered.
  let canGoBack = $state(false);
  onMount(() => (canGoBack = history.length > 1));
</script>

<Frame>
  <ErrorPage
    status={404}
    title="No site at this address"
    message="The page was moved, or the address has a typo. Your sites are not affected."
    hideActions
    minHeight="0"
  >
    {#snippet actions()}
      <Button href="/templates/">Back to templates</Button>
      {#if canGoBack}<Button variant="outlined" onclick={() => history.back()}>Go back</Button>{/if}
    {/snippet}
  </ErrorPage>
</Frame>
