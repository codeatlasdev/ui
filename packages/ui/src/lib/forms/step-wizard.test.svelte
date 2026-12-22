<script lang="ts">
  import StepWizard from './StepWizard.svelte';
  import { createStepForm, type StepFormOptions } from './step-form.svelte.js';

  let { options }: { options: StepFormOptions } = $props();

  // svelte-ignore state_referenced_locally
  export const form = createStepForm(options);
</script>

<StepWizard {form}>
  {#snippet reviewExtra(answers)}<p class="total">Total: {answers.qty}</p>{/snippet}
</StepWizard>
