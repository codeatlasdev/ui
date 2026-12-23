<script lang="ts">
  // A new cafe and its standing order, with the delivery label writing itself beside the form.
  import { AppForm, Button, ChipGroup, FormSection, NumberField, Select, TextField, toast } from '@codeatlasdev/ui';
  import { type CoffeeId, coffee, coffees } from '../torra/data/coffees';
  import OrderPreview from './users/OrderPreview.svelte';

  let { base }: { base: string } = $props();

  let name = $state('');
  let area = $state('');
  let contact = $state('');
  let email = $state('');
  let coffeeId = $state('serra');
  let kg = $state<number | null>(8);
  let every = $state('14');
  let tried = $state(false);
  let saved = $state(false);

  const coffeeOpts = coffees.map((c) => ({ value: c.id, label: `${c.name}, $${c.price} a kilo` }));
  const rhythm = [{ value: '7', label: 'Weekly' }, { value: '14', label: 'Every 2 weeks' }, { value: '28', label: 'Every 4 weeks' }];
  const nameError = $derived(tried && !name.trim() ? 'Write the cafe name, it goes on the bags.' : '');
  const emailError = $derived(tried && !/^\S+@\S+\.\S+$/.test(email) ? 'We send invoices here, like name@cafe.com.' : '');
  const kgError = $derived(tried && !kg ? 'At least 1 kg.' : '');

  function save() {
    tried = true;
    if (nameError || emailError || kgError) return;
    saved = true;
    toast.success(`${name} added`, { description: 'Their first order is on the plan for Thursday.' });
    setTimeout(() => location.assign(`${base}/users/`), 1800);
  }
</script>

<AppForm title="Add a cafe" description="Set the standing order now; you can change it any week." backHref="{base}/users/" asideKind="preview" asideWidth="24rem">
  <FormSection title="The cafe">
    <TextField label="Cafe name" bind:value={name} error={nameError} autocomplete="organization" />
    <TextField label="Neighbourhood" bind:value={area} />
    <TextField label="Who orders" bind:value={contact} autocomplete="name" />
    <TextField label="Email" type="email" bind:value={email} error={emailError} autocomplete="email" />
  </FormSection>

  <FormSection title="Standing order" layout="stack">
    <Select label="Coffee" bind:value={coffeeId} options={coffeeOpts} />
    <NumberField label="Kilos per delivery" bind:value={kg} min={1} max={60} error={kgError} />
    <ChipGroup label="How often" items={rhythm} bind:value={every} />
  </FormSection>

  {#snippet aside()}
    <OrderPreview {name} {area} {contact} coffee={coffee(coffeeId as CoffeeId)} kg={kg ?? 0} every={Number(every)} />
  {/snippet}

  {#snippet footer()}
    <Button variant="ghost" href="{base}/users/">Cancel</Button>
    <Button variant="filled" onclick={save} disabled={saved}>{saved ? 'Added' : 'Add cafe'}</Button>
  {/snippet}
</AppForm>
