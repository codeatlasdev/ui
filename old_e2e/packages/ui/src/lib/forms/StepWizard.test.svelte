<script lang="ts">
  import { untrack } from 'svelte';
  import StepWizard from './StepWizard.svelte';
  import { createStepForm, type StepForm, type StepFormOptions } from './step-form.svelte.js';

  let { options, onform, submitLabel, autofocus = true }: { options: StepFormOptions; onform?: (f: StepForm) => void; submitLabel?: string; autofocus?: boolean } = $props();
  const form = untrack(() => createStepForm(options));
  untrack(() => onform?.(form));
</script>

<StepWizard {form} {submitLabel} {autofocus} />
