<script lang="ts">
  import { Card, EmptyState, Screen, TextField } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  let step = $state(0);
  const draft = createResource<{ company: string; contact: string }>(async () => ({ company: 'Acme Corp', contact: 'ana@acme.example' }));
  const steps = [{ label: 'Company' }, { label: 'Contact' }, { label: 'Review' }];
</script>

<Screen
  kind="wizard"
  resource={draft}
  entity={{ title: 'New deal' }}
  {steps}
  bind:step
  primary={{ id: 'next', label: step === steps.length - 1 ? 'Create deal' : 'Continue', run: () => (step = Math.min(step + 1, steps.length - 1)) }}
  secondary={[{ id: 'back', label: 'Back', disabled: step === 0, run: () => (step = Math.max(step - 1, 0)) }]}
>
  {#snippet empty()}<EmptyState title="No draft to continue" />{/snippet}
  {#snippet children(d)}
    <Card title={steps[step]?.label}>
      {#if step === 0}<TextField label="Company" value={d.company} />{:else if step === 1}<TextField label="Contact email" value={d.contact} />{:else}<p>{d.company}, {d.contact}.</p>{/if}
    </Card>
  {/snippet}
</Screen>
