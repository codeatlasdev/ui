<script lang="ts">
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { Eye, EyeOff } from '@lucide/svelte';
  import { uid } from '../../utils/index.js';
  import { fieldWidth, type FieldWidth } from '../../utils/field-width.js';
  import type { FieldVariant } from '../../theme/components.js';
  import '../field-variant.css';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { textField } from '../../i18n/groups/textField.js';
  import { common } from '../../i18n/groups/common.js';
  import '../field-optional.css';
  import { useFieldCounter } from '../field-counter.svelte.js';
  import '../field-counter.css';
  import { Autosave, type OnSave } from '../Autosave/autosave.svelte.js';
  import AutosaveStatus from '../Autosave/AutosaveStatus.svelte';
  const t = useMessages(textField, common);

  interface Props
    extends Omit<HTMLInputAttributes, 'value' | 'class' | 'children' | 'size' | 'prefix' | 'oninput' | 'onchange' | 'onfocus' | 'onblur'> {
    label?:        string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`), for inline fields in a list or toolbar. */
    hideLabel?:    boolean;
    placeholder?:  string;
    value?:        string;
    type?:         string;
    error?:        string;
    description?:  string;
    /** @deprecated Use `description` instead */
    helperText?:   string;
    disabled?:     boolean;
    required?:     boolean;
    /** Shows "(optional)" after the label, as text in the accessible name (ignored with `required`, #1215). */
    optional?:     boolean;
    /** `false` hides the asterisk of a `required` field (the input stays `required`), for forms where nothing is optional. */
    requiredIndicator?: boolean;
    readonly?:     boolean;
    autocomplete?: HTMLInputAttributes["autocomplete"];
    leading?:      Snippet;
    trailing?:     Snippet;
    /**
     * Addon before the input, inside the field border, set apart by a divider. A string is static text
     * (`https://`, `$`): it is read after the label, as part of the field's description, and a click on
     * it focuses the input. A snippet is interactive content (a `Button`, `IconButton` or select) that
     * keeps its own name and Tab stop.
     */
    prefix?:       string | Snippet;
    /** Addon after the input, same rules as `prefix`. */
    suffix?:       string | Snippet;
    /** `type="password"` only: adds an eye button inside the field that shows or hides the value (`aria-pressed`, localized name). */
    revealable?:   boolean;
    /** Content under the field and its hint, such as a "Forgot password?" link or a strength meter. */
    below?:        Snippet;
    /**
     * Character counter `n/max` beside the hint, counting against `maxlength`. `{ max }` sets a soft limit
     * instead (typing goes past it, error tone), `{ from }` hides it below that many characters and
     * `{ warnAt }` (default `0.9`) is where the warning tone starts and a screen reader hears the count, once.
     */
    counter?:      boolean | { max?: number; from?: number; warnAt?: number };
    size?:         'sm' | 'md';
    /** `full` (default) fills the row; `auto` and `fit` size to the content; any CSS length sets the width. Written to `--ca-field-width`, so a `Toolbar` sets it for every field inside. */
    width?:         FieldWidth;
    /** How the field is drawn: `outlined` (the style's own), `filled` or `underline`. Default follows the theme (`components.field.variant`). */
    variant?:         FieldVariant;
    /** Loading placeholder: same size as the loaded field, disabled, announced as busy. */
    skeleton?:     boolean;
    /**
     * Autosave (#1211): saves the value on blur or Enter, shows "Saving…", "Saved" or an error with "Try again"
     * under the field, and keeps the typed text when the save fails. Resolve `false` (or throw) to refuse the
     * value. Esc on a changed field puts the last saved value back without calling it. A newer save aborts
     * the previous one through `signal`, so answers never land out of order.
     */
    onsave?:       OnSave<string>;
    /** With `onsave`: also save this many milliseconds after the last keystroke. Default: only on blur and Enter. */
    autosaveDelay?: number;
    class?:        string;
    name?:         string;
    /** The input's `id`, generated when absent. The label's `for` and the hint, error, counter and text-addon ids derive from it (`<id>-hint`, `<id>-err`, `<id>-count`, `<id>-pre`, `<id>-suf`). */
    id?:           string | null;
    /** Ids of other elements that describe the input (a help paragraph, an error summary). They are read after the field's own text-addon, hint or error and counter ids. */
    'aria-describedby'?: string | null;
    /** The native `<input>`, to focus it or read it. */
    ref?:          HTMLInputElement | null;
    oninput?:      (value: string) => void;
    onchange?:     (value: string) => void;
    onfocus?:      (e: FocusEvent) => void;
    onblur?:       (e: FocusEvent) => void;
  }

  let {
    label,
    hideLabel    = false,
    placeholder = '',
    value        = $bindable(''),
    type         = 'text',
    error,
    description,
    helperText,
    disabled     = false,
    required     = false,
    optional     = false,
    requiredIndicator = true,
    readonly     = false,
    autocomplete,
    leading,
    trailing,
    prefix,
    suffix,
    revealable   = false,
    below,
    counter,
    size         = 'md',
    width,
    variant,
    skeleton     = false,
    onsave,
    autosaveDelay = 0,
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
  const generatedId = uid('tf');
  // A caller's id replaces the generated one, and every related id follows it (#1313).
  const id    = $derived(idProp || generatedId);
  const count = useFieldCounter(() => ({ counter, maxlength: rest.maxlength, value, focused }));
  const hint  = $derived(description ?? helperText);
  const saveId = $derived(`${id}-save`);
  // Text addons describe the field ("https://", ".com"), so they join the accessible description.
  const prefixId = $derived(`${id}-pre`);
  const suffixId = $derived(`${id}-suf`);
  // The field's own ids first, then a caller's (a help paragraph, an error summary), which are kept (#1316);
  // the same order as Select, Dialog and Sheet (#1066).
  const describedBy = $derived(
    [
      typeof prefix === 'string' && prefix ? prefixId : '',
      typeof suffix === 'string' && suffix ? suffixId : '',
      error ? `${id}-err` : hint ? `${id}-hint` : '',
      onsave ? saveId : '',
      count.visible ? `${id}-count` : '',
      ariaDescribedby,
    ].filter(Boolean).join(' ') || undefined
  );

  const auto = new Autosave<string>(untrack(() => value), () => onsave);
  onDestroy(() => auto.destroy());
  // A value set from outside while nobody is editing (data that loaded, a reset) is the new saved value.
  $effect(() => {
    const v = value;
    untrack(() => { if (!focused && auto.state !== 'saving') auto.saved = v; });
  });
  function keydown(e: KeyboardEvent) {
    rest.onkeydown?.(e as KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement });
    if (!onsave || e.defaultPrevented) return;
    if (e.key === 'Enter') void auto.save(value);
    else if (e.key === 'Escape' && (value !== auto.saved || auto.state === 'saving' || auto.state === 'error')) {
      // Esc undoes the edit first; only an unchanged field lets the key reach a dialog behind it.
      e.preventDefault();
      e.stopPropagation();
      value = auto.revert();
    }
  }

  /** A click on a text addon is a click on the field: focus the input, like a label would. */
  function focusInput(e: MouseEvent) {
    if (e.target === e.currentTarget) ref?.focus();
  }
  /** A type's usual keyboard and autofill by default (#1213); an explicit `inputmode` / `autocomplete` wins. */
  const KEYBOARD: Record<string, Pick<HTMLInputAttributes, 'inputmode' | 'autocomplete'>> = {
    email: { inputmode: 'email', autocomplete: 'email' },
    tel: { inputmode: 'tel', autocomplete: 'tel' },
    url: { inputmode: 'url', autocomplete: 'url' },
  };
  const keyboard = $derived(KEYBOARD[type]);

  const canReveal = $derived(revealable && type === 'password');
  let revealed    = $state(false);
  const inputType = $derived(canReveal && revealed ? 'text' : type);
</script>

<div class="ca-tf {className}" style:--ca-field-width={fieldWidth(width)} data-ca-field={variant} aria-busy={skeleton ? 'true' : undefined} data-skeleton={skeleton ? '' : undefined} data-autosave={onsave ? auto.state : undefined} class:ca-tf--sm={size === 'sm'} class:ca-tf--error={!!error} class:ca-tf--disabled={disabled}>
  {#if label}
    <label for={id} class="ca-tf__label" class:ca-sr-only={hideLabel}>
      {label}{#if required && requiredIndicator}<span class="ca-tf__req" aria-hidden="true"> *</span>{/if}{#if optional && !required}{' '}<span class="ca-field-optional">({t().common.optional})</span>{/if}
    </label>
  {/if}

  <!-- A click on the frame's padding (the input is one line inside it) focuses the input, like its label (#1056). -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="ca-tf__wrap" onclick={focusInput} class:ca-tf__wrap--focused={focused} class:ca-tf__wrap--error={!!error} class:ca-tf__wrap--addons={!!prefix || !!suffix}>
    {#if prefix}
      {#if typeof prefix === 'string'}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <span id={prefixId} class="ca-tf__addon ca-tf__addon--prefix ca-tf__addon--text" aria-disabled={disabled || skeleton ? 'true' : undefined} onclick={focusInput}>{prefix}</span>
      {:else}
        <span class="ca-tf__addon ca-tf__addon--prefix">{@render prefix()}</span>
      {/if}
    {/if}
    {#if leading}
      <span class="ca-tf__adorn ca-tf__adorn--lead" aria-hidden="true">{@render leading()}</span>
    {/if}

    <input
      {...rest}
      bind:this={ref}
      {id}
      type={inputType}
      {name}
      {placeholder}
      disabled={disabled || skeleton}
      {required}
      {readonly}
      autocomplete={autocomplete ?? keyboard?.autocomplete}
      inputmode={rest.inputmode ?? keyboard?.inputmode}
      bind:value
      class="ca-tf__input"
      aria-describedby={describedBy}
      aria-invalid={error || auto.state === 'error' ? 'true' : undefined}
      onfocus={(e) => { focused = true; onfocus?.(e); }}
      onblur={(e) => { focused = false; onblur?.(e); if (onsave) void auto.save(value); }}
      oninput={(e) => {
        const v = (e.target as HTMLInputElement).value;
        if (onsave && autosaveDelay > 0) auto.schedule(v, autosaveDelay);
        oninput?.(v);
      }}
      onkeydown={keydown}
      onchange={(e) => onchange?.((e.target as HTMLInputElement).value)}
    />

    {#if trailing || canReveal}
      <span class="ca-tf__adorn ca-tf__adorn--trail">
        {@render trailing?.()}
        {#if canReveal}
          <button
            type="button"
            class="ca-tf__reveal"
            aria-label={revealed ? t().textField.hidePassword : t().textField.showPassword}
            aria-pressed={revealed}
            disabled={disabled || skeleton}
            onclick={() => (revealed = !revealed)}
          >
            {#if revealed}<EyeOff size={size === 'sm' ? 14 : 16} aria-hidden="true" />{:else}<Eye size={size === 'sm' ? 14 : 16} aria-hidden="true" />{/if}
          </button>
        {/if}
      </span>
    {/if}

    {#if suffix}
      {#if typeof suffix === 'string'}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <span id={suffixId} class="ca-tf__addon ca-tf__addon--suffix ca-tf__addon--text" aria-disabled={disabled || skeleton ? 'true' : undefined} onclick={focusInput}>{suffix}</span>
      {:else}
        <span class="ca-tf__addon ca-tf__addon--suffix">{@render suffix()}</span>
      {/if}
    {/if}
  </div>

  {#snippet message()}
    {#if error}
      <p id="{id}-err" class="ca-tf__hint ca-tf__hint--error" role="alert">{error}</p>
    {:else if hint}
      <p id="{id}-hint" class="ca-tf__hint">{hint}</p>
    {/if}
  {/snippet}
  <!-- With a counter the hint and the count share a row; the row stays while the hint does, so a shown
       error is never re-mounted (and re-announced) when the count appears. -->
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

  {#if onsave}
    <AutosaveStatus id={saveId} state={auto.state} onretry={() => void auto.save(value, true)} />
  {/if}

  {#if below}
    <div class="ca-tf__below">{@render below()}</div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* ── Root ──────────────────────────────────────────────────── */
    .ca-tf {
      display: flex;
      flex-direction: column;
      gap: var(--ca-tf-gap, var(--ca-field-gap, var(--ca-space-1)));
      width: var(--ca-field-width, 100%);
      /* As a grid or flex item it may shrink below the input's intrinsic width (size="20"). */
      min-width: var(--ca-field-min-width, 0);
    }

    /* ── Label ─────────────────────────────────────────────────── */
    .ca-tf__label {
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
      line-height: var(--ca-tf-label-line-height, var(--ca-field-label-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-tf-label-tracking, var(--ca-field-label-tracking, inherit));
      user-select: none;
    }

    .ca-tf__req {
      color: var(--ca-field-required-color, var(--ca-semantic-error));
    }

    /* ── Input wrapper ─────────────────────────────────────────── */
    .ca-tf__wrap {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      height: var(--ca-control-height);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      padding: 0 var(--ca-space-2-5);
      background: var(--ca-field-bg);
      border: var(--ca-field-border-width, var(--ca-border-width)) solid var(--ca-field-border-color);
      box-shadow: var(--ca-field-shadow);
      transition:
        border-color var(--ca-paint-fast) var(--ca-ease-standard),
        box-shadow   var(--ca-paint-fast) var(--ca-ease-standard);
    }

    /* Focus follows the real focus (:has), not the JS `--focused` class: WebKit keeps focus in the
       input after an Enter submit while the class drops (#1349). */
    .ca-tf__wrap:has(.ca-tf__input:focus),
    .ca-tf__wrap--addons:focus-within {
      border-color: var(--ca-focus-ring);
      box-shadow: 0 0 0 var(--ca-border-width-focus) var(--ca-focus-ring);
    }

    .ca-tf__wrap--error {
      border-color: var(--ca-semantic-error);
      box-shadow: var(--ca-tf-error-ring, 0 0 0 var(--ca-border-width-focus) color-mix(in oklab, var(--ca-semantic-error) 18%, transparent));
    }

    /* One edge per control: focus on a field in error keeps the error border and turns its halo
       solid, never a second stroke of another colour (#1349). */
    .ca-tf__wrap--error:has(.ca-tf__input:focus),
    .ca-tf__wrap--error.ca-tf__wrap--addons:focus-within {
      border-color: var(--ca-semantic-error);
      box-shadow: 0 0 0 var(--ca-border-width-focus) var(--ca-semantic-error);
    }

    /* forced-colors drops box-shadow: the focus is an outline in the system colour. */
    @media (forced-colors: active) {
      .ca-tf__wrap:has(.ca-tf__input:focus),
      .ca-tf__wrap--addons:focus-within { outline: 2px solid Highlight; }
    }

    .ca-tf--disabled .ca-tf__wrap {
      background: var(--ca-action-disabled-bg);
      border-color: var(--ca-outline-default);
      cursor: not-allowed;
    }

    /* ── Input ─────────────────────────────────────────────────── */
    .ca-tf__input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: none;
      outline: none;
      font-family: var(--ca-font-sans);
      font-size: var(--ca-input-font-size);
      color: var(--ca-text-primary);
      padding: 0;
      line-height: var(--ca-tf-line-height, var(--ca-input-line-height, 1));
      letter-spacing: var(--ca-tf-letter-spacing, var(--ca-input-letter-spacing, normal));
      /* Remove browser autofill background */
      -webkit-text-fill-color: var(--ca-text-primary);
    }

    .ca-tf__input::placeholder {
      color: var(--ca-text-hint);
      -webkit-text-fill-color: var(--ca-text-hint);
    }

    .ca-tf__input:disabled {
      cursor: not-allowed;
      color: var(--ca-text-disabled);
      -webkit-text-fill-color: var(--ca-text-disabled);
    }

    /* Autofill override */
    .ca-tf__input:-webkit-autofill,
    .ca-tf__input:-webkit-autofill:focus {
      -webkit-box-shadow: 0 0 0 1000px var(--ca-field-bg) inset;
      -webkit-text-fill-color: var(--ca-text-primary);
      caret-color: var(--ca-text-primary);
    }

    /* ── Adornments ────────────────────────────────────────────── */
    .ca-tf__adorn {
      display: flex;
      align-items: center;
      color: var(--ca-text-hint);
      flex-shrink: 0;
      line-height: 0;
    }

    .ca-tf__adorn--trail { gap: var(--ca-space-1); }

    /* Reveal toggle: sized to the field's own height inside the wrap, so it adds no layout shift;
       the global (pointer: coarse) rule in base.css extends its hit area to 44px. */
    .ca-tf__reveal {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-tf-reveal-size, var(--ca-space-7));
      height: var(--ca-tf-reveal-size, var(--ca-space-7));
      margin-inline-end: calc(var(--ca-space-1) * -1);
      padding: 0;
      border: none;
      border-radius: var(--ca-tf-reveal-radius, var(--ca-radius-sm));
      background: transparent;
      color: var(--ca-text-hint);
      cursor: pointer;
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-tf__reveal :global(svg) {
      width: var(--ca-tf-reveal-icon-size, auto);
      height: var(--ca-tf-reveal-icon-size, auto);
    }
    .ca-tf__reveal:hover { color: var(--ca-text-primary); }
    .ca-tf__reveal:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: calc(var(--ca-border-width-focus) * -1);
    }
    .ca-tf__reveal:disabled { cursor: not-allowed; color: var(--ca-text-disabled); }

    /* ── Addons (InputGroup): inside the border, full height, set apart by a divider ─────────── */
    .ca-tf__wrap--addons { overflow: hidden; }

    .ca-tf__addon {
      display: flex;
      align-items: center;
      align-self: stretch;
      flex-shrink: 0;
      gap: var(--ca-space-1);
      padding: 0 var(--ca-space-2);
      background: var(--ca-tf-addon-bg, var(--ca-action-hover));
      color: var(--ca-text-secondary);
      font-size: var(--ca-input-font-size);
      white-space: nowrap;
    }
    /* Pull the addon over the wrapper padding so it touches the border; the divider is an inset
       shadow (no border on a surface that already has one). */
    .ca-tf__addon--prefix {
      margin-inline: calc(var(--ca-space-2-5) * -1) 0;
      box-shadow: inset calc(var(--ca-border-width) * -1) 0 0 var(--ca-outline-control);
    }
    .ca-tf__addon--suffix {
      margin-inline: 0 calc(var(--ca-space-2-5) * -1);
      box-shadow: inset var(--ca-border-width) 0 0 var(--ca-outline-control);
    }
    .ca-tf__addon--text { cursor: text; user-select: none; }
    /* A control in an addon is already as tall as the field minus its own padding. */
    .ca-tf__addon:has(button, a, select) { padding: 0 var(--ca-space-1); }

    .ca-tf--disabled .ca-tf__addon {
      background: transparent;
      color: var(--ca-text-disabled);
      cursor: not-allowed;
    }

    .ca-tf__below { font-size: var(--ca-font-size-caption); }
    /* A `below` snippet that renders nothing (a link hidden while there is an error) takes no gap. */
    .ca-tf__below:empty { display: none; }

    /* ── Helper / error text ───────────────────────────────────── */
    .ca-tf__hint {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-field-hint-color, var(--ca-text-secondary));
      margin: 0;
      line-height: var(--ca-tf-hint-leading, var(--ca-field-hint-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-tf-hint-tracking, var(--ca-field-hint-tracking, inherit));
    }

    .ca-tf__hint--error {
      color: var(--ca-semantic-error);
    }

    /* ── Size: sm ──────────────────────────────────────────────── */
    .ca-tf--sm .ca-tf__wrap {
      height: var(--ca-control-height-sm);
      padding: 0 var(--ca-space-2);
    }

    .ca-tf--sm .ca-tf__input {
      font-size: var(--ca-input-font-size-sm);
    }

    .ca-tf--sm .ca-tf__addon {
      font-size: var(--ca-input-font-size-sm);
    }
    .ca-tf--sm .ca-tf__addon--prefix { margin-inline-start: calc(var(--ca-space-2) * -1); }
    .ca-tf--sm .ca-tf__addon--suffix { margin-inline-end: calc(var(--ca-space-2) * -1); }

}
</style>
