<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { stepper } from '../../i18n/groups/stepper.js';
  import { Check, X } from '@lucide/svelte';
  import StepperCompact from './StepperCompact.svelte';
  import './stepper.css';
  import './stepper-compact.css';
  const t = useMessages(stepper);

  export interface StepItem {
    label: string;
    description?: string;
  }

  /** Other attributes go to the root `<nav>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label' | 'onselect'> {
    steps: StepItem[];
    /**
     * Bindable. The step the user is on, 0-indexed: earlier steps are done (✓). `null`: no step reached, for an
     * explainer ("4 steps from zero to live") with `readonly`: every step numbered, none done or current. The
     * `compact` orientation reads `null` as the first step. @default 0
     */
    current?: number | null;
    /**
     * `horizontal`: steps in a row, text under each number. `vertical`: a list, number then text.
     * `auto` (default): vertical when the stepper is narrower than 40rem (container query), horizontal above.
     * `compact`: one line, "Step 2 of 6" and the current label, over a thin progress bar (`role="progressbar"`):
     * for many steps on a phone, where the vertical list would push the form down (#1050).
     */
    orientation?: 'horizontal' | 'vertical' | 'auto' | 'compact';
    /**
     * `numbers` (default): numbered circles with ✓ on done steps. `dots`: small dots with the labels, for the stages
     * of a record. `bar`: one thin segment per step and no visible text, for a list card; display only, each step is
     * still read out. In `dots` and `bar` the step reached is filled too. @default 'numbers'
     */
    variant?: 'numbers' | 'dots' | 'bar';
    /** `error`: the current step failed or was refused. It is drawn in the error colour and said in its name. */
    status?: 'error';
    /** `false` keeps only the labels (the descriptions take a line each under them). @default true */
    showDescriptions?: boolean;
    /**
     * Display only (where a journey stands, an explainer): a list with no buttons, the same look. A screen reader
     * reads each step with its number and whether it is done. @default false
     */
    readonly?: boolean;
    /**
     * A step was chosen (`current` is already set): a number in the list, or a step of the `compact` menu, which
     * offers the done steps and the current one and disables the later ones.
     */
    onselect?: (index: number) => void;
    class?: string;
  }

  let { steps, current = $bindable(0), orientation = 'auto', variant = 'numbers', status, showDescriptions = true, readonly = false, onselect, class: className = '', ...rest }: Props = $props();

  function select(i: number) {
    current = i;
    onselect?.(i);
  }

  // `null` (no step reached): the list marks no step; the compact summary, a position in a flow, starts at the first.
  const at = $derived(current ?? -1);

  const name = (i: number, label: string, done: boolean) =>
    t().stepper.step(i + 1, label, done) + (status === 'error' && i === at ? `, ${t().stepper.error}` : '');
</script>

{#if variant === 'bar'}
  <div {...rest} class="ca-stepper {className}">
    <ol class="ca-stepper__segments" aria-label={t().stepper.label}>
      {#each steps as step, i}
        <li class={['ca-stepper__segment', { 'ca-stepper__segment--done': i <= at, 'ca-stepper__segment--error': status === 'error' && i === at }]} aria-current={i === at ? 'step' : undefined}>
          <span class="ca-sr-only">{name(i, step.label, i < at)}</span>
        </li>
      {/each}
    </ol>
  </div>
{:else if orientation === 'compact'}
  <StepperCompact {...rest} {steps} at={current ?? 0} {status} {readonly} {select} class={className} />
{:else}
<svelte:element this={readonly ? 'div' : 'nav'} {...rest} aria-label={readonly ? undefined : t().stepper.label} class={['ca-stepper', { 'ca-stepper--dots': variant === 'dots' }, className]}>
  <ol class="ca-stepper__list" data-orientation={orientation} aria-label={readonly ? t().stepper.label : undefined}>
  {#each steps as step, i}
    {@const done = i < at}
    {@const active = i === at}
    <li class={['ca-stepper__step', { 'ca-stepper__step--done': done, 'ca-stepper__step--active': active, 'ca-stepper__step--error': active && status === 'error' }]} aria-current={readonly && active ? 'step' : undefined}>
      {#snippet mark()}
        {#if active && status === 'error'}<X size={variant === 'dots' ? 8 : 14} stroke-width={variant === 'dots' ? 4 : 2.5} />{:else if variant === 'dots'}{:else if done}<Check size={14} stroke-width={2.5} />{:else}<span>{i + 1}</span>{/if}
      {/snippet}
      {#if readonly}
        <span class="ca-stepper__bubble" data-ca-blur="ultra-thin" aria-hidden="true">{@render mark()}</span>
        <span class="ca-sr-only">{name(i, step.label, done)}</span>
      {:else}
        <button
          type="button"
          class="ca-stepper__bubble"
          data-ca-blur="ultra-thin"
          aria-current={active ? 'step' : undefined}
          aria-label={name(i, step.label, done)}
          onclick={() => select(i)}
        >{@render mark()}</button>
      {/if}
      <div class="ca-stepper__text">
        <span class="ca-stepper__label" aria-hidden={readonly ? 'true' : undefined}>{step.label}</span>
        {#if step.description && showDescriptions}
          <span class="ca-stepper__desc">{step.description}</span>
        {/if}
      </div>
    </li>
    {#if i < steps.length - 1}
      <li class={['ca-stepper__line', { 'ca-stepper__line--done': done }]} aria-hidden="true"></li>
    {/if}
  {/each}
  </ol>
</svelte:element>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Vertical (explicit, or auto in a narrow container): number then text, a short rail between steps. */
    .ca-stepper__list[data-orientation='vertical'] {
      flex-direction: column;
      align-items: stretch;

      & .ca-stepper__step {
        position: static;
        flex: none;
        flex-direction: row;
        align-items: flex-start;
        gap: var(--ca-space-3);
      }
      & .ca-stepper__bubble { flex: none; }
      & .ca-stepper__step::after { content: none; }
      & .ca-stepper__text {
        align-items: flex-start;
        text-align: start;
        max-width: none;
        padding-top: var(--ca-space-1-5);
      }
      & .ca-stepper__line {
        display: block;
        flex: none;
        width: var(--ca-border-width-strong);
        height: var(--ca-space-3);
        margin: var(--ca-space-1) 0;
        margin-inline-start: calc(var(--ca-space-4) - var(--ca-border-width-strong) / 2);
      }
    }
    @container ca-stepper (max-width: 40rem) {
      .ca-stepper__list[data-orientation='auto'] {
        flex-direction: column;
        align-items: stretch;

        & .ca-stepper__step {
          position: static;
          flex: none;
          flex-direction: row;
          align-items: flex-start;
          gap: var(--ca-space-3);
        }
        & .ca-stepper__bubble { flex: none; }
        & .ca-stepper__step::after { content: none; }
        & .ca-stepper__text {
          align-items: flex-start;
          text-align: start;
          max-width: none;
          padding-top: var(--ca-space-1-5);
        }
        & .ca-stepper__line {
          display: block;
          flex: none;
          width: var(--ca-border-width-strong);
          height: var(--ca-space-3);
          margin: var(--ca-space-1) 0;
          margin-inline-start: calc(var(--ca-space-4) - var(--ca-border-width-strong) / 2);
        }
      }
    }
}
</style>
