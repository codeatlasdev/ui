<script lang="ts">
  import { Card, Progress, Stack } from '@codeatlasdev/ui';

  const jobs = [
    { name: 'Products', detail: 'Reading your catalog' },
    { name: 'Orders', detail: 'Waiting for the payment provider' },
    { name: 'Customers', detail: 'Matching 214 contacts' },
  ];
</script>

<Card title="Syncing your shop" headingLevel={3} full>
  <Stack gap="4">
    {#each jobs as job (job.name)}
      <div>
        <p><strong>{job.name}</strong> <span>{job.detail}</span></p>
        <Progress indeterminate label={job.detail} />
      </div>
    {/each}
  </Stack>
</Card>

<style>
  p { margin: 0 0 var(--ca-space-1-5); font-size: var(--ca-font-size-body2); }
  span { color: var(--ca-text-secondary); }
</style>
