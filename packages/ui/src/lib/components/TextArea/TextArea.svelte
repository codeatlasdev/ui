<script lang="ts">
  import type { HTMLTextareaAttributes } from 'svelte/elements';
  import { uid } from '../../utils/index.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { common } from '../../i18n/groups/common.js';
  import '../field-optional.css';
  import { useFieldCounter } from '../field-counter.svelte.js';
  import '../field-counter.css';
  const t = useMessages(common);

  interface Props
    extends Omit<HTMLTextareaAttributes, 'value' | 'class' | 'children' | 'rows' | 'oninput' | 'onchange' | 'onfocus' | 'onblur'> {
    label?:       string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`). */
    hideLabel?:   boolean;
    placeholder?: string;
    value?:       string;
    rows?:        number;
    minRows?:     number;
    error?:       string;
    description?: string;
    /** @deprecated Use `description` instead */
    helperText?:  string;
    disabled?:    boolean;
    required?:    boolean;
    /** Shows "(optional)" after the label, as text in the accessible name (ignored with `required`, #1215). */
    optional?:    boolean;
    readonly?:    boolean;
    resize?:      'none' | 'vertical' | 'horizontal' | 'both';
    /**
     * Character counter `n/max` beside the hint, counting against `maxlength`. `{ max }` sets a soft limit
     * instead (typing goes past it, error tone), `{ from }` hides it below that many characters and
     * `{ warnAt }` (default `0.9`) is where the warning tone starts and a screen reader hears the count, once.
     */
    counter?:     boolean | { max?: number; from?: number; warnAt?: number };
    class?:       string;
    name?:        string;
    /** The textarea's `id`, generated when absent. The label's `for` and the hint, error and counter ids derive from it (`<id>-hint`, `<id>-err`, `<id>-count`). */
    id?:          string | null;
    /** Ids of other elements that describe the textarea (a help paragraph, an error summary). They are read after the field's own hint or error and counter ids. */
    'aria-describedby'?: string | null;
    /** The native `<textarea>`, to focus it or read it. */
    ref?:         HTMLTextAreaElement | null;
    oninput?:     (value: string) => void;
    onchange?:    (value: string) => void;
    onfocus?:     (e: FocusEvent) => void;
    onblur?:      (e: FocusEvent) => void;
  }

  let {
    label,
    hideLabel    = false,
    placeholder = '',
    value        = $bindable(''),
    rows         = 4,
    minRows,
    error,
    description,
    helperText,
    disabled     = false,
    required     = false,
    optional     = false,
    readonly     = false,
    resize       = 'vertical',
    counter,
    class: className = '',
    name,
    id: idProp,
    'aria-describedby': ariaDescribedby,
    ref          = $bindable(null),
    oninput,
    onchange,
    onfocus,
    onblur,
    ...rest
  }: Props = $props();

  let focused = $state(false);
  const generatedId = uid('ta');
  // A caller's id replaces the generated one, and every related id follows it (#1313).
  const id    = $derived(idProp || generatedId);
  const hint  = $derived(description ?? helperText);
  const count = useFieldCounter(() => ({ counter, maxlength: rest.maxlength, value, focused }));
  // The field's own ids first, then a caller's (a help paragraph, an error summary), which are kept (#1316);
  // the same order as Select, Dialog and Sheet (#1066).
  const describedBy = $derived(
    [
      error ? `${id}-err` : hint ? `${id}-hint` : '',
      count.visible ? `${id}-count` : '',
      ariaDescribedby,
    ].filter(Boolean).join(' ') || undefined
  );

  // min-height is computed in CSS from the row count so it follows density and font scale
  const minRows_ = $derived(minRows ?? rows);
</script>

<div
  class="ca-ta {className}"
  class:ca-ta--error={!!error}
  class:ca-ta--disabled={disabled}
>
  {#if label}
    <label for={id} class="ca-ta__label" class:ca-sr-only={hideLabel}>
      {label}{#if required}<span class="ca-ta__req" aria-hidden="true"> *</span>{/if}{#if optional && !required}{' '}<span class="ca-field-optional">({t().common.optional})</span>{/if}
    </label>
  {/if}

  <div class="ca-ta__wrap" class:ca-ta__wrap--focused={focused} class:ca-ta__wrap--error={!!error}>
    <textarea
      {...rest}
      bind:this={ref}
      {id}
      {name}
      {placeholder}
      {rows}
      {disabled}
      {required}
      {readonly}
      bind:value
      class="ca-ta__input"
      style="--ta-resize:{resize}; --ta-min-rows:{minRows_}"
      aria-describedby={describedBy}
      aria-invalid={error ? 'true' : undefined}
      onfocus={(e) => { focused = true; onfocus?.(e); }}
      onblur={(e) => { focused = false; onblur?.(e); }}
      oninput={(e) => oninput?.((e.target as HTMLTextAreaElement).value)}
      onchange={(e) => onchange?.((e.target as HTMLTextAreaElement).value)}
    ></textarea>
  </div>

  {#snippet message()}
    {#if error}
      <p id="{id}-err" class="ca-ta__hint ca-ta__hint--error" role="alert">{error}</p>
    {:else if hint}
      <p id="{id}-hint" class="ca-ta__hint">{hint}</p>
    {/if}
  {/snippet}
  <!-- Same row as TextField: hint and count side by side, the row kept while the hint is shown. -->
  {#if count.on && (count.visible || error || hint)}
    <div class="ca-field-foot">
      {@render message()}
      {#if count.visible}
        <p id="{id}-count" class="ca-field-counter" class:ca-field-counter--warn={count.level === 'warn'} class:ca-field-counter--over={count.level === 'over'}>
          <span aria-hidden="true">{count.text}</span><span class="ca-sr-only">{count.label}</span>
        </p>
      {/if}
    </div>
  {:else}
    {@render message()}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* ── Root ──────────────────────────────────────────────────── */
    .ca-ta {
      display: flex;
      flex-direction: column;
      gap: var(--ca-ta-gap, var(--ca-field-gap, var(--ca-space-1)));
      width: 100%;
    }

    /* ── Label ─────────────────────────────────────────────────── */
    .ca-ta__label {
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
      line-height: var(--ca-ta-label-line-height, var(--ca-field-label-leading, var(--ca-line-height-snug)));
      user-select: none;
    }

    .ca-ta__req {
      color: var(--ca-semantic-error);
    }

    /* ── Textarea wrapper ──────────────────────────────────────── */
    .ca-ta__wrap {
      display: flex;
      box-sizing: border-box;
      /* --ca-ta-min-height is the visible box: the wrapper, border included. The input stretches to fill it. */
      min-height: var(--ca-ta-min-height, 0);
      /* A box of several lines never takes the pill (#834): the control radius capped at --ca-radius-lg, derived here so
         a --ca-radius-control set on any wrapper applies; --ca-radius-control-multiline replaces the derived value. */
      border-radius: var(--ca-radius-control-multiline, min(var(--ca-radius-control), var(--ca-radius-lg)));
      background: var(--ca-field-bg);
      border: var(--ca-border-width) solid var(--ca-field-border-color);
      box-shadow: var(--ca-field-shadow);
      transition:
        border-color var(--ca-duration-fast) var(--ca-ease-standard),
        box-shadow   var(--ca-duration-fast) var(--ca-ease-standard);
      overflow: hidden;
    }

    .ca-ta__wrap:focus-within {
      border-color: var(--ca-focus-ring);
      box-shadow: 0 0 0 var(--ca-border-width-focus) var(--ca-focus-ring);
    }

    .ca-ta__wrap--error {
      border-color: var(--ca-semantic-error);
      box-shadow: 0 0 0 var(--ca-border-width-focus) color-mix(in oklab, var(--ca-semantic-error) 18%, transparent);
    }

    /* One edge per control: focus in error keeps the error border, halo turns solid (#1349). */
    .ca-ta__wrap--error:focus-within {
      border-color: var(--ca-semantic-error);
      box-shadow: 0 0 0 var(--ca-border-width-focus) var(--ca-semantic-error);
    }

    @media (forced-colors: active) {
      .ca-ta__wrap:focus-within { outline: 2px solid Highlight; }
    }

    .ca-ta--disabled .ca-ta__wrap {
      background: var(--ca-action-disabled-bg);
      border-color: var(--ca-outline-default);
      cursor: not-allowed;
    }

    /* ── Textarea ──────────────────────────────────────────────── */
    .ca-ta__input {
      display: block;
      flex: 1;
      min-width: 0;
      width: 100%;
      padding: var(--ca-space-2) var(--ca-space-2-5);
      background: transparent;
      border: none;
      outline: none;
      font-family: var(--ca-font-sans);
      font-size: var(--ca-input-font-size);
      color: var(--ca-text-primary);
      box-sizing: border-box;
      line-height: var(--ca-line-height-relaxed);
      -webkit-text-fill-color: var(--ca-text-primary);
      resize: var(--ta-resize, vertical);
      min-height: calc(var(--ta-min-rows) * var(--ca-space-6) + 2 * var(--ca-space-2));
    }

    .ca-ta__input::placeholder {
      color: var(--ca-text-hint);
      -webkit-text-fill-color: var(--ca-text-hint);
    }

    .ca-ta__input:disabled {
      cursor: not-allowed;
      color: var(--ca-text-disabled);
      -webkit-text-fill-color: var(--ca-text-disabled);
    }

    /* ── Helper / error text ───────────────────────────────────── */
    .ca-ta__hint {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      margin: 0;
      line-height: var(--ca-line-height-snug);
    }

    .ca-ta__hint--error {
      color: var(--ca-semantic-error);
    }

}
</style>
