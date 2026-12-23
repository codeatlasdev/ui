<script lang="ts">
  import { FormSection, NumberField, Select } from '@codeatlasdev/ui';
  import { cafes } from '../../torra/data/cafes';
  import { daysLate } from '../../torra/data/rhythm';
  import { orders, orderKg } from '../../torra/data/orders';
  import { plural } from '../../torra/format';

  let cutoff = $state('14');
  let late = $state<number | null>(3);
  let free = $state<number | null>(15);

  const hours = [{ value: '10', label: '10:00' }, { value: '12', label: '12:00' }, { value: '14', label: '14:00' }, { value: '16', label: '16:00' }];
  const flagged = $derived(cafes.filter((c) => daysLate(c) >= (late ?? 1)));
  const freeCount = $derived(orders.filter((o) => orderKg(o) >= (free ?? 0)).length);
</script>

<FormSection title="Courier" layout="stack">
  <Select label="Order cutoff" bind:value={cutoff} options={hours} />
  <p>An order placed after {cutoff}:00 ships the next day.</p>
</FormSection>

<FormSection title="Late cafes" layout="stack">
  <NumberField label="Days past their rhythm" bind:value={late} min={1} max={30} />
  <p>Now: {flagged.length ? `${flagged.map((c) => c.name).join(', ')} shows as late.` : 'no cafe shows as late.'}</p>
</FormSection>

<FormSection title="Free delivery" layout="stack">
  <NumberField label="From this many kilos" bind:value={free} min={0} max={100} />
  <p>{freeCount} of this week's {plural(orders.length, 'order')} ship free.</p>
</FormSection>

<style>
  p { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
