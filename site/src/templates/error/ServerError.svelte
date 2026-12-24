<script lang="ts">
  import { Button, ErrorPage } from '@codeatlasdev/ui';
  import Frame from './Frame.svelte';
</script>

<Frame>
  <ErrorPage
    status={500}
    title="Our dashboard failed to load"
    message="The fault is on our side. Published sites stay online. Quote reference HY-4F2A if you write to us."
    onretry={() => location.reload()}
    hideActions
    minHeight="0"
  >
    {#snippet actions()}
      <Button variant="outlined" href="/templates/error/maintenance/">Service status</Button>
      <Button variant="ghost" href="/templates/">Back to templates</Button>
    {/snippet}
  </ErrorPage>
</Frame>
