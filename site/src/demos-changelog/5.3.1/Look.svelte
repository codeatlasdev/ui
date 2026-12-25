<script lang="ts">
  import { Alert, Button, Card, Chip, SegmentedControl, Stat, Switch, TextField } from '@codeatlasdev/ui';

  /** `off` ends the look of the page for what is inside, so both sides are the same markup. */
  let { look }: { look: 'on' | 'off' } = $props();
  let period = $state('month');
  let remind = $state(true);
</script>

<div class="look" data-ca-look={look}>
  <Card title="Invoices" description="March, 18 clients">
    <div class="body">
      <SegmentedControl aria-label="Period" bind:value={period} items={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      <div class="stats"><Stat label="Paid" value="$12,480" hint="14 clients" /><Stat label="Waiting" value="$3,150" hint="4 clients" /></div>
      <div class="row"><Chip label="Overdue" count={2} /><Chip label="Recurring" /></div>
      <TextField label="Client" placeholder="Search a client" />
      <Switch label="Remind clients by email" bind:checked={remind} />
      <Alert severity="warning" title="Two invoices are late">The oldest is 12 days past its date.</Alert>
      <div class="row"><Button size="sm">New invoice</Button><Button size="sm" variant="outlined">Export</Button><Button size="sm" variant="ghost">Dismiss</Button></div>
    </div>
  </Card>
</div>

<style>
  .look { inline-size: 100%; }
  .body { display: grid; gap: var(--ca-space-4); justify-items: stretch; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr)); gap: var(--ca-space-4); }
  .row { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
</style>
