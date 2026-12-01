<script lang="ts">
  import { DirtyGuardDialog, createDirtyGuard, Button, EditableSection, Select, TextField, Toaster } from '@codeatlasdev/ui';

  let values = $state<Record<string, unknown>>({ name: 'Ana Souza', email: '', phone: '+55 11 99999-0000', city: 'São Paulo' });
  let dirty = $state(false);
  let section = $state<EditableSection>();
  let left = $state(false);
  const guard = createDirtyGuard(() => dirty, { onstay: () => section?.focus() });

  // The server answers; `true` goes back to reading, `false` keeps the draft.
  async function onsave(patch: Record<string, unknown>) {
    await new Promise((r) => setTimeout(r, 400));
    values = { ...values, ...patch };
    return true;
  }
</script>

<div class="contact">
  <EditableSection
    bind:this={section}
    title="Contact"
    {values}
    fields={[
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'city', label: 'City' },
    ]}
    {onsave}
    bind:dirty
  >
    {#snippet edit({ draft })}
      <TextField label="Name" bind:value={draft.name as string} />
      <TextField label="Email" type="email" bind:value={draft.email as string} />
      <TextField label="Phone" bind:value={draft.phone as string} />
      <Select label="City" options={[{ value: 'São Paulo', label: 'São Paulo' }, { value: 'Recife', label: 'Recife' }]} bind:value={draft.city as string} />
    {/snippet}
  </EditableSection>
  <Button variant="outlined" size="sm" onclick={() => guard.leave(() => (left = true))}>Go to another tab</Button>
  {#if left}<p>You left the section.</p>{/if}
  <DirtyGuardDialog {guard} />
  <Toaster />
</div>

<style>
  .contact { display: grid; gap: var(--ca-space-3); width: 100%; max-width: 40rem; }
</style>
