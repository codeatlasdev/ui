<script lang="ts">
  import { ChipGroup, FormSection, NumberField, Switch } from '@codeatlasdev/ui';
  import CoffeeBag from '../../torra/CoffeeBag.svelte';
  import { coffee } from '../../torra/data/coffees';
  import { orders, orderKg, orderedKg } from '../../torra/data/orders';
  import { plural } from '../../torra/format';

  let drum = $state<number | null>(12);
  let days = $state(['tue', 'thu']);
  let autoPlan = $state(true);

  const week = orders.reduce((sum, o) => sum + orderKg(o), 0);
  const DAYS = [
    { value: 'mon', label: 'Mon' }, { value: 'tue', label: 'Tue' }, { value: 'wed', label: 'Wed' },
    { value: 'thu', label: 'Thu' }, { value: 'fri', label: 'Fri' },
  ];
  const batches = $derived(drum ? Math.ceil(week / drum) : 0);
</script>

<FormSection title="Drum" description="What one batch holds, roasted." layout="stack">
  <NumberField label="Kilos per batch" bind:value={drum} min={3} max={30} />
  <p>This week's {week} kg of orders take {plural(batches, 'batch', 'batches')}.</p>
</FormSection>

<FormSection title="Roast days" description="Batches are planned on these days only." layout="stack">
  <ChipGroup label="Days" hideLabel items={DAYS} multiple bind:value={days} />
  <p>{days.length && batches ? `About ${plural(Math.ceil(batches / days.length), 'batch', 'batches')} on each roast day.` : 'No roast day: nothing gets planned.'}</p>
</FormSection>

<FormSection title="Planning" layout="stack">
  <CoffeeBag coffee={coffee('huila')} />
  <Switch label="Add a batch when a coffee runs short" bind:checked={autoPlan} />
  <p>{autoPlan ? `${coffee('huila').name} goes on today's drum: ${orderedKg('huila')} kg ordered, ${coffee('huila').stock} kg on the shelf.` : 'Short coffees are only flagged. You plan the batch.'}</p>
</FormSection>

<style>
  p { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
