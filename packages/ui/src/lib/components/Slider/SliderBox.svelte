<script lang="ts">
  // Internal: the label and value line of a Slider and the help under its track.
  import type { Snippet } from 'svelte';

  interface Props {
    label?: string;
    value?: string;
    description?: string;
    descriptionId: string;
    disabled: boolean;
    class: string;
    /** A press on the name focuses the first thumb, as a field label does. */
    onlabel: () => void;
    children: Snippet;
  }

  let { label, value, description, descriptionId, disabled, class: className, onlabel, children }: Props = $props();
</script>

<div class={['ca-slider-box', className]} data-disabled={disabled ? '' : undefined}>
  {#if label || value !== undefined}
    <div class="ca-slider-box__head">
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      {#if label}<span class="ca-slider-box__label" onclick={onlabel}>{label}</span>{/if}
      {#if value !== undefined}<output class="ca-slider-box__value">{value}</output>{/if}
    </div>
  {/if}
  {@render children()}
  {#if description}<p id={descriptionId} class="ca-slider-box__desc">{description}</p>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-slider-box { display: flex; flex-direction: column; gap: var(--ca-space-1); width: 100%; min-width: 0; }
    .ca-slider-box__head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ca-space-3); font-size: var(--ca-font-size-label); }
    .ca-slider-box__label { font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
    .ca-slider-box__value { margin-inline-start: auto; font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }
    .ca-slider-box__desc { margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
    .ca-slider-box[data-disabled] .ca-slider-box__label { color: var(--ca-text-disabled); }
}
</style>
