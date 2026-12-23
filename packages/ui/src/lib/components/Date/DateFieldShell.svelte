<script lang="ts">
  /**
   * Internal: the chrome shared by DateField, TimeField, DatePicker and DateRangePicker: label,
   * the bordered group around the segments, the hidden native-form input, and the error or
   * description line. The segments and the trigger button are passed in as snippets. Not exported
   * from the package.
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Component, Snippet } from 'svelte';
  import { X } from '@lucide/svelte';
  import DateSegments from './DateSegments.svelte';
  import type { FieldVariant } from '../../theme/field-tokens.js';
  import '../field-variant.css';
  import '../field-ring.css';
  import { fieldBox } from '../../utils/field-box.js';
  import type { FieldState } from './field-state.svelte.js';

  /** Other attributes go to the field's control: the segment group (the `<input>` of a native `DateField`); `class` goes to the wrapper. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'id' | 'role' | 'aria-label' | 'aria-labelledby' | 'aria-disabled'> {
    /** Base id; ids derived from it: `-label`, `-err`, `-hint`. */
    id: string;
    /** Its segments are rendered (unless `segments` is given); it receives the focus when the label is clicked. */
    field: FieldState;
    label?: string;
    /** Label for assistive tech only (`.ca-sr-only`). */
    hideLabel?: boolean;
    /** `--ca-field-width` of the field. */
    width?: string;
    description?: string;
    error?: string;
    disabled: boolean;
    readonly: boolean;
    required: boolean;
    size: 'sm' | 'md';
    variant?: FieldVariant;
    class: string;
    /** Popover state of a picker: marks the group `data-state="open"`. */
    open?: boolean;
    /** A picker: renders the calendar button with this icon after the segments. */
    triggerIcon?: Component<{ size?: number; strokeWidth?: number; 'aria-hidden'?: 'true' }>;
    triggerLabel?: string;
    /** `aria-haspopup` of the trigger: `dialog` (a calendar, default) or `listbox` (a list of times). */
    triggerPopup?: 'dialog' | 'listbox';
    /** Bound to the calendar button (the popover anchors to it and focus returns to it). */
    triggerEl?: HTMLElement | null;
    onToggle?: () => void;
    /** A clear button before the trigger while `hasValue` (`clearable` pickers, #1210). */
    onClear?: () => void;
    clearLabel?: string;
    hasValue?: boolean;
    /**
     * A range wraps everything in `<div role="group" id>`, labels with a `<span>` and names the
     * group with `aria-label` (it holds two fields, each with its own segments).
     */
    range?: boolean;
    /** Hidden input for native forms (ISO string); omitted when there is no `name`. */
    name?: string;
    formValue?: string;
    /** Bound to the group element (FieldState reads its segments from it). */
    wrap: HTMLElement | null;
    /** Replaces the default segments of `field` (a range renders two fields). */
    segments?: Snippet;
  }

  let {
    id,
    field,
    label,
    hideLabel = false,
    width,
    description,
    error,
    disabled,
    readonly,
    required,
    size,
    variant,
    class: className,
    open,
    triggerIcon: TriggerIcon,
    triggerLabel,
    triggerPopup = 'dialog',
    triggerEl = $bindable(),
    onToggle,
    onClear,
    clearLabel,
    hasValue = false,
    range = false,
    name,
    formValue,
    wrap = $bindable(),
    segments,
    ...rest
  }: Props = $props();

  const describedBy = $derived(error ? `${id}-err` : description ? `${id}-hint` : undefined);
  const focusFirst = () => !disabled && field.focusFirst();
</script>

{#snippet body()}
  <div class={['ca-date', className, { 'ca-date--sm': size === 'sm', 'ca-date--error': !!error, 'ca-date--disabled': disabled }]} style:--ca-field-width={width} data-ca-field={variant}>
    {#if label}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <svelte:element this={range ? 'span' : 'div'} class={['ca-date__label', { 'ca-sr-only': hideLabel }]} id="{id}-label" onclick={focusFirst}>
        {label}{#if required}<span class="ca-date__req" aria-hidden="true"> *</span>{/if}
      </svelte:element>
    {/if}

    <div
      {...rest}
      class="ca-date__wrap"
      data-ca-field-ring={fieldBox({ error, disabled, readonly })}
      role="group"
      bind:this={wrap}
      aria-label={range ? label : undefined}
      aria-labelledby={!range && label ? `${id}-label` : undefined}
      aria-describedby={[describedBy, rest['aria-describedby']].filter(Boolean).join(' ') || undefined}
      aria-disabled={range ? undefined : disabled}
      data-invalid={!range && (error || field.invalid) ? '' : undefined}
      data-disabled={!range && disabled ? '' : undefined}
      data-state={!range && open ? 'open' : undefined}
    >
      {#if segments}
        {@render segments()}
      {:else}
        <DateSegments
          {field}
          base={id}
          labelId={label ? `${id}-label` : undefined}
          {disabled}
          {readonly}
          invalid={!!error || field.invalid}
        />
      {/if}
      {#if onClear && hasValue && !disabled && !readonly}
        <button type="button" class="ca-date__clear" aria-label={clearLabel} onclick={onClear}>
          <X size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      {/if}
      {#if TriggerIcon}
        <button
          type="button"
          class="ca-date__trigger"
          bind:this={triggerEl}
          aria-label={triggerLabel}
          aria-haspopup={triggerPopup}
          aria-expanded={open}
          aria-controls={open ? `${id}-content` : undefined}
          data-segment="trigger"
          data-state={open ? 'open' : 'closed'}
          {disabled}
          onclick={() => {
            if (!readonly) onToggle?.();
          }}
        >
          <TriggerIcon size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      {/if}
    </div>
    {#if name}
      <input
        {name}
        value={formValue ?? ''}
        {required}
        tabindex="-1"
        aria-hidden="true"
        class="ca-sr-only ca-x-date-form-input"
      />
    {/if}

    {#if error}
      <p id="{id}-err" class="ca-date__hint ca-date__hint--error" role="alert">{error}</p>
    {:else if description}
      <p id="{id}-hint" class="ca-date__hint">{description}</p>
    {/if}
  </div>
{/snippet}

{#if range}
  <div role="group" {id}>{@render body()}</div>
{:else}
  {@render body()}
{/if}
