<script lang="ts">
  import StepWizard from './StepWizard.svelte';
  import { createStepForm, type StepFormOptions } from './step-form.svelte.js';

  let { options }: { options: StepFormOptions } = $props();

  // svelte-ignore state_referenced_locally
  export const form = createStepForm(options);
</script>

<StepWizard {form}>
  {#snippet fieldInput(field, { value, set, attrs })}
    <button type="button" {...attrs} onclick={() => set('red')}>{field.label}: {value || 'pick'}</button>
  {/snippet}
  {#snippet draftExtra(draft, set)}
    <button type="button" onclick={() => set('qty', '9')}>nine for {draft.name}</button>
  {/snippet}
  {#snippet rowExtra(item)}<span>row {item.id}</span>{/snippet}
</StepWizard>
