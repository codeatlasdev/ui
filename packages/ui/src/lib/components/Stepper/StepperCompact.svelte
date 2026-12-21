<script lang="ts">
  // The `compact` orientation of `Stepper` (#1050): "Step 2 of 6" and the current label (a menu of the steps unless
  // `readonly`) over a thin progress bar. Internal: rendered by `Stepper`, which owns `current`, the root props and the CSS
  // (`stepper-compact.css`: its classes are `Stepper`'s public parts).
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import { stepper } from '../../i18n/groups/stepper.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import '../bare-button.css';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import type { StepItem } from './Stepper.svelte';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    steps: StepItem[];
    /** The step shown, 0-indexed. */
    at: number;
    readonly: boolean;
    select: (index: number) => void;
    class: string;
  }

  let { steps, at, readonly, select, class: className, ...rest }: Props = $props();

  const t = useMessages(stepper);
  const n = $derived(Math.min(at + 1, steps.length));
  const count = $derived(t().stepper.progress(n, steps.length));
  const step = $derived(steps[at]);
</script>

<svelte:element this={readonly ? 'div' : 'nav'} {...rest} aria-label={readonly ? undefined : t().stepper.label} class="ca-stepper ca-stepper--compact {className}">
  <p class="ca-stepper__summary">
    <span class="ca-stepper__count">{count}</span>
    {#if step && !readonly}
      <DropdownMenu side="bottom" align="start">
        {#snippet triggerChild(props)}
          <button type="button" class="ca-x-bare-button ca-stepper__jump" {...props}>
            <span class="ca-stepper__label">{step.label}</span><ChevronDown size={14} aria-hidden="true" />
          </button>
        {/snippet}
        {#each steps as s, i (i)}
          <DropdownMenuItem disabled={i > at} onclick={() => select(i)}>{t().stepper.step(i + 1, s.label, i < at)}</DropdownMenuItem>
        {/each}
      </DropdownMenu>
    {:else if step}<span class="ca-stepper__label">{step.label}</span>{/if}
  </p>
  <div
    class="ca-stepper__bar"
    role="progressbar"
    aria-label={step ? `${count}: ${step.label}` : count}
    aria-valuemin={1}
    aria-valuemax={steps.length}
    aria-valuenow={n}
    style="--ca-stepper-progress:{steps.length ? n / steps.length : 0}"
  ><span class="ca-stepper__bar-fill"></span></div>
</svelte:element>
