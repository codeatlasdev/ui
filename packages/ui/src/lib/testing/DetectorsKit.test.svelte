<script lang="ts">
  import Button from '../components/Button/Button.svelte';
  import Card from '../components/Card/Card.svelte';
  import EmptyState from '../components/EmptyState/EmptyState.svelte';
  import KpiCard from '../components/KpiCard/KpiCard.svelte';
  import KpiGrid from '../components/KpiGrid/KpiGrid.svelte';
  import Stepper from '../components/Stepper/Stepper.svelte';
  import TextField from '../components/TextField/TextField.svelte';
</script>

<main style="padding: 16px; display: grid; gap: 16px">
  <h1>Overview</h1>
  <KpiGrid>
    <KpiCard title="Open chats" value="1,284" trend={12} hint="vs last week" />
    <KpiCard title="Resolved" value="940" trend={-3} hint="vs last week" />
    <KpiCard title="Waiting" value="37" hint="since 9:00" />
  </KpiGrid>
  <Stepper steps={[{ label: 'Account', description: 'Your details' }, { label: 'Plan' }, { label: 'Billing' }]} current={1} />
  <Card title="Profile" headingLevel={2}>
    <form style="display: grid; gap: 12px">
      <TextField label="Name" value="Ana" />
      <TextField label="Email" type="email" value="ana@example.com" />
      <TextField label="Company" value="Acme" />
      <div style="display: flex; gap: 8px">
        <Button type="submit">Save</Button>
        <Button type="button" variant="outlined">Cancel</Button>
      </div>
    </form>
  </Card>
  <Card title="Queue" headingLevel={2}>
    <EmptyState size="row" title="Nothing pending" />
  </Card>
</main>
