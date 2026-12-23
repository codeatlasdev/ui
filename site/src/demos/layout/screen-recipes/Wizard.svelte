<script lang="ts">
  import { Avatar, Card, EmptyState, PropertyList, PropertyRow, RadioGroup, Screen, TextArea, TextField } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { Handshake } from '@lucide/svelte';

  let step = $state(0);
  let deal = $state({ company: 'Acme Corp', site: 'https://acme.example', size: 'medium', contact: 'Ana Souza', email: 'ana@acme.example', note: 'Asked for a 12-month term.' });
  const draft = createResource(async () => deal);
  const steps = [{ label: 'Company' }, { label: 'Contact' }, { label: 'Review' }];
  const sizes = [
    { value: 'small', label: 'Up to 10 people', description: 'Set up in a day' },
    { value: 'medium', label: '11 to 100 people', description: 'With an onboarding call' },
    { value: 'large', label: 'More than 100', description: 'With a person of ours on site' },
  ];
  const size = $derived(sizes.find((s) => s.value === deal.size)?.label);
  const m = {
    empty: 'No draft to continue', company: 'Company', site: 'Website', siteHint: 'The logo and the address come from it.', size: 'How many people work there?',
    contact: 'Contact', email: 'Email', note: 'What they asked for', summary: 'Summary', plan: 'Size',
  };
</script>

<Screen
  kind="wizard"
  resource={draft}
  entity={{ title: 'New deal', icon: Handshake, tone: 'cat-1' }}
  {steps}
  bind:step
  primary={{ id: 'next', label: step === steps.length - 1 ? 'Create deal' : 'Continue', run: () => { step = Math.min(step + 1, steps.length - 1); } }}
  secondary={[{ id: 'back', label: 'Back', disabled: step === 0, run: () => { step = Math.max(step - 1, 0); } }]}
>
  {#snippet empty()}<EmptyState title={m.empty} />{/snippet}
  {#snippet children()}
    <Card title={['Who is it for?', 'Who do we talk to?', 'Ready to create'][step]} gap="md">
      {#if step === 0}
        <TextField label={m.company} bind:value={deal.company} />
        <TextField label={m.site} type="url" description={m.siteHint} bind:value={deal.site} />
        <p class="ask">{m.size}</p>
        <RadioGroup aria-label={m.size} variant="cards" columns={1} items={sizes} bind:value={deal.size} />
      {:else if step === 1}
        <TextField label={m.contact} bind:value={deal.contact} />
        <TextField label={m.email} type="email" bind:value={deal.email} />
        <TextArea label={m.note} bind:value={deal.note} />
      {:else}
        <div class="who"><Avatar alt={deal.company} size="lg" shape="rounded" decorative /><div><strong>{deal.company}</strong><p>{deal.note}</p></div></div>
        <PropertyList label={m.summary}>
          <PropertyRow label={m.plan}>{#snippet value()}{size}{/snippet}</PropertyRow>
          <PropertyRow label={m.contact}>{#snippet value()}{deal.contact}{/snippet}</PropertyRow>
          <PropertyRow label={m.email}>{#snippet value()}{deal.email}{/snippet}</PropertyRow>
        </PropertyList>
      {/if}
    </Card>
  {/snippet}
</Screen>

<style>
  .ask { margin: 0; font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-medium); }
  .who { display: flex; align-items: center; gap: var(--ca-space-3); }
  .who p { margin: 0; color: var(--ca-text-secondary); }
</style>
