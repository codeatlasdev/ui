<script lang="ts">
  import AppForm from '../AppForm/AppForm.svelte';
  import AppSettings from '../AppSettings/AppSettings.svelte';
  import EmptyState from '../EmptyState/EmptyState.svelte';
  import FormSection from './FormSection.svelte';

  let { page, headingLevel }: { page: 'settings' | 'form' | 'nested'; headingLevel?: 2 | 3 | 4 | 5 | 6 } = $props();
  const tabs = [{ value: 'general', label: 'General' }];
</script>

<main>
  {#if page === 'settings'}
    <AppSettings title="Settings" {tabs}>
      <FormSection title="Theme" description="Pick one" {headingLevel}>Body</FormSection>
      <EmptyState title="Nothing here" />
    </AppSettings>
  {:else if page === 'nested'}
    <FormSection title="Your profile" layout="stack">
      <p>Avatar row</p>
      <FormSection layout="grid"><label>Name <input /></label><label>Email <input /></label></FormSection>
    </FormSection>
  {:else}
    <AppForm title="New user">
      <FormSection title="Account" {headingLevel}>Body</FormSection>
    </AppForm>
  {/if}
</main>
