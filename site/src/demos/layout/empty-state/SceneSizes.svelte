<script lang="ts">
  import { Button, Card, EmptyState } from '@codeatlasdev/ui';
</script>

<div class="row">
  <Card flush>
    <EmptyState bare scene="inbox" sceneSize="sm" title="No messages" description="New messages show here." />
  </Card>
  <EmptyState scene="search" title="No results" description="Change the search or clear the filters.">
    {#snippet actions()}<Button size="sm" variant="outlined">Clear filters</Button>{/snippet}
  </EmptyState>
  <EmptyState scene="offline" sceneSize="lg" title="You are offline" description="Changes are saved here and sent when you reconnect.">
    {#snippet actions()}<Button size="sm">Try again</Button>{/snippet}
  </EmptyState>
</div>

<style>
  .row { display: grid; gap: var(--ca-space-6); }
</style>
