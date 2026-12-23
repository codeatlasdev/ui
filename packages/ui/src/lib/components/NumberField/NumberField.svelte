<script lang="ts">
  import type { HTMLAttributes, HTMLInputAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { numberField } from '../../i18n/groups/numberField.js';
  import { Minus, Plus } from '@lucide/svelte';
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import { Autosave, type OnSave } from '../Autosave/autosave.svelte.js';
  import AutosaveStatus from '../Autosave/AutosaveStatus.svelte';
  import { uid } from '../../utils/index.js';
  import { fieldBox } from '../../utils/field-box.js';
  import { fieldWidth, type FieldWidth } from '../../utils/field-width.js';
  import type { FieldVariant } from '../../theme/field-tokens.js';
  import '../field-variant.css';
  import { common } from '../../i18n/groups/common.js';
  import { clamp } from '../../utils/math.js';
  import { add, decimalOf, parseNumber } from './number-text.js';
  import '../field-optional.css';
  import '../field-ring.css';
  const t = useMessages(numberField, common);

  /** Other attributes go to the root `<div>`; `id` and `autofocus` go to the input. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'onchange' | 'role' | 'aria-labelledby' | 'id' | 'autofocus' | 'placeholder' | 'enterkeyhint'> {
    /** The input's `id` (`label for`, `FormErrorSummary` links); the label, hint and error ids follow it. Generated when absent. */
    id?:          string;
    /** Focuses the input when it mounts; a `Dialog` keeps that focus on open instead of focusing its panel. */
    autofocus?:   boolean;
    /** Bindable. `null` when the field is empty (the user cleared it). */
    value?:       number | null;
    /** The input's `placeholder`. */
    placeholder?: string;
    /** The input's `enterkeyhint`: the label of the Enter key on a virtual keyboard. */
    enterkeyhint?: HTMLInputAttributes['enterkeyhint'];
    /** With `locale`: how the value is shown while the field is not focused (`{ minimumFractionDigits: 2 }` gives `1.234,50`). Editing shows the plain number. */
    format?:      Intl.NumberFormatOptions;
    /**
     * `false`: the field always holds a number. Emptied, it reports nothing and shows the last one again when left.
     * @default true
     */
    nullable?:    boolean;
    min?:         number;
    max?:         number;
    step?:        number;
    label?:       string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
    hideLabel?:   boolean;
    /** `full` (default) fills the row; `auto` and `fit` size to the content; any CSS length sets the width. Written to `--ca-field-width`, so a `Toolbar` sets it for every field inside. */
    width?:       FieldWidth;
    /** `false` drops the +/- buttons: a compact numeric input that sizes to its content. Arrow keys still step the value. Default `true`. */
    steppers?:    boolean;
    disabled?:    boolean;
    class?:       string;
    error?:       string;
    description?: string;
    required?:    boolean;
    /** Shows "(optional)" after the label, as text in the accessible name (ignored with `required`, #1215). */
    optional?:    boolean;
    name?:        string;
    size?:        'sm' | 'md' | 'lg';
    /** How the field is drawn: `outlined` (the whole outline), `filled` (a tint) or `underline` (one line). Default: the theme's (`components.field.variant`), else the surface style's own. */
    variant?:        FieldVariant;
    /** A companion control after the number, usually its unit (a `Select` of units). Rendered in the same row; the field becomes a `role="group"` named by `label`, so the pair reads as one control. Give the companion its own accessible name (`hideLabel` + `label`). */
    suffix?:      Snippet;
    /**
     * Locale the user types in (BCP 47). With it the field reads and shows that locale's decimal mark
     * (`2,5` in `pt-BR`; a `.` is accepted too) and is a text input with `inputmode="decimal"` and
     * `role="spinbutton"`, stepped by ArrowUp/ArrowDown and Home/End. Without it the field is a native
     * `type="number"`, whose decimal mark follows the browser.
     */
    locale?:      string;
    /** Called with the new value, `null` when the field was cleared. */
    onchange?:    (value: number | null) => void;
    /**
     * Saves on blur and Enter, with "Saving…", "Saved" or an error with "Try again" under the field; Escape
     * restores the saved number. Resolve `false` (or throw) to refuse it: the typed number stays.
     */
    onsave?:      OnSave<number | null>;
  }

  let {
    value    = $bindable(0),
    nullable = true,
    min,
    max,
    step     = 1,
    label,
    hideLabel = false,
    width,
    steppers = true,
    disabled = false,
    class: className = '',
    error,
    description,
    required = false,
    optional = false,
    name,
    size     = 'md',
    variant,
    suffix,
    locale,
    placeholder,
    enterkeyhint,
    format,
    onchange,
    onsave,
    id: inputId = uid('nf'),
    autofocus,
    ...rest
  }: Props = $props();

  let focused = $state(false);

  /** Text mode (`locale` set): the user's text while typing; `null` shows the formatted value. */
  let draft = $state<string | null>(null);
  const decimal = $derived(decimalOf(locale));
  const plain = $derived(value == null ? '' : String(value).replace('.', decimal));
  const formatter = $derived(locale && format ? new Intl.NumberFormat(locale, format) : undefined);
  const shown = $derived(draft ?? (formatter && !focused && value != null ? formatter.format(value) : plain));
  // Text mode: a native number input cannot take a decimal comma in an English browser (#1209), so the
  // field is a text input that is a spinbutton of its own (`onkeydown` steps it).
  const mode = $derived(locale
    ? { type: 'text', inputmode: 'decimal', autocomplete: 'off', role: 'spinbutton', value: shown,
        'aria-valuenow': value ?? undefined, 'aria-valuemin': min, 'aria-valuemax': max } as const
    : { type: 'number', value: value ?? '', min, max, step } as const);

  const bound = (n: number) => clamp(n, min ?? Number.NEGATIVE_INFINITY, max ?? Number.POSITIVE_INFINITY);

  function set(next: number | null) {
    if (next === value || (next === null && !nullable)) return;
    value = next;
    onchange?.(next);
  }

  const auto = new Autosave<number | null>(untrack(() => value), () => onsave, (v) => {
    draft = null;
    set(v);
  });
  onDestroy(() => auto.destroy());
  // A value set from outside while nobody is editing is the new saved value.
  $effect(() => {
    const v = value;
    untrack(() => { if (!focused && auto.state !== 'saving') auto.saved = v; });
  });

  // An empty field steps to 0, clamped to min/max.
  function increment() {
    set(bound(value == null ? 0 : add(value, step)));
  }

  function decrement() {
    set(bound(value == null ? 0 : add(value, -step)));
  }

  /** A step button leaves the input unfocused: no blur or Enter follows, so it saves by itself. */
  function press(step: () => void) {
    step();
    if (onsave) void auto.save(value);
  }

  function handleInput(e: Event) {
    const el = e.target as HTMLInputElement;
    if (locale) {
      draft = el.value;
      const n = parseNumber(el.value);
      if (n !== undefined) set(n);
      return;
    }
    // A native number input reports "" both when empty and while the text is not a number yet ("-"):
    // only a really empty field clears the value (#1209).
    if (el.value === '') {
      if (!el.validity.badInput) set(null);
      return;
    }
    const v = parseFloat(el.value);
    if (!Number.isNaN(v)) set(v);
  }

  /** Clamps a typed value to min/max and shows it: at once, a form submitted by Enter reads the input. */
  function settle(el: HTMLInputElement) {
    draft = null;
    if (value != null) set(bound(value));
    // The input keeps its own text: an emptied, half-typed or clamped one shows the value again.
    if (locale) el.value = shown;
    else if (el.validity.badInput || (el.value === '' ? value != null : Number(el.value) !== value)) el.value = String(value ?? '');
  }

  /** Leaving the field. */
  function commit(e: FocusEvent) {
    focused = false;
    settle(e.target as HTMLInputElement);
    if (onsave) void auto.save(value);
  }

  function onkeydown(e: KeyboardEvent) {
    const el = e.currentTarget as HTMLInputElement;
    if (e.key === 'Enter' && (onsave || !nullable)) {
      settle(el);
      if (onsave) void auto.save(value);
    } else if (onsave && e.key === 'Escape' && (value !== auto.saved || auto.state !== 'idle' || (!nullable && el.value === ''))) {
      // Escape undoes the edit first; only an unchanged field lets the key reach a dialog behind it.
      e.preventDefault();
      e.stopPropagation();
      set(auto.revert());
      settle(el);
    }
    if (!locale) return;
    const keys: Record<string, () => void> = {
      ArrowUp: increment,
      ArrowDown: decrement,
      Home: () => min !== undefined && set(min),
      End: () => max !== undefined && set(max),
    };
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    draft = null;
    run();
  }

  let atMin = $derived(min !== undefined && value != null && value <= min);
  let atMax = $derived(max !== undefined && value != null && value >= max);
</script>

<div {...rest}
  class={['ca-nf', className, { 'ca-nf--sm': size === 'sm', 'ca-nf--lg': size === 'lg', 'ca-nf--error': !!error, 'ca-nf--disabled': disabled }]}
  style:--ca-field-width={fieldWidth(width)}
  data-ca-field={variant}
  role={suffix ? 'group' : undefined}
  aria-labelledby={suffix && label ? `${inputId}-label` : undefined}
>
  {#if label}
    <label id={suffix ? `${inputId}-label` : undefined} for={inputId} class={['ca-nf__label', { 'ca-sr-only': hideLabel }]}>
      {label}{#if required}<span class="ca-nf__req" aria-hidden="true"> *</span>{/if}{#if optional && !required}{' '}<span class="ca-field-optional">({t().common.optional})</span>{/if}
    </label>
  {/if}

  {#snippet control()}
  <div class={['ca-nf__wrap', { 'ca-nf__wrap--focused': focused, 'ca-nf__wrap--error': !!error }]} data-ca-field-ring={fieldBox({ error, disabled })}>
    {#if steppers}
      <button
        type="button"
        class="ca-nf__btn"
        aria-label={t().numberField.decrease}
        disabled={disabled || atMin}
        onclick={() => press(decrement)}
      >
        <Minus size={14} />
      </button>
    {/if}
    <!-- The app asked for it (a dialog's first field, #1826). -->
    <!-- svelte-ignore a11y_autofocus -->
    <input
      {...mode}
      {autofocus}
      id={inputId}
      name={formatter ? undefined : name}
      {placeholder}
      {enterkeyhint}
      {disabled}
      {required}
      class="ca-nf__input"
      aria-describedby={[error ? `${inputId}-err` : description ? `${inputId}-hint` : '', onsave ? `${inputId}-save` : ''].filter(Boolean).join(' ') || undefined}
      aria-invalid={error || auto.state === 'error' ? 'true' : undefined}
      onfocus={() => (focused = true)}
      onblur={commit}
      oninput={handleInput}
      {onkeydown}
    />
    <!-- A formatted display is not what a form sends: the plain number goes in its own field. -->
    {#if formatter && name && !disabled}<input type="hidden" {name} value={plain} />{/if}
    {#if steppers}
      <button
        type="button"
        class="ca-nf__btn"
        aria-label={t().numberField.increase}
        disabled={disabled || atMax}
        onclick={() => press(increment)}
      >
        <Plus size={14} />
      </button>
    {/if}
  </div>
  {/snippet}

  {#if suffix}
    <div class="ca-nf__row">
      {@render control()}
      <div class="ca-nf__suffix">{@render suffix()}</div>
    </div>
  {:else}
    {@render control()}
  {/if}

  {#if error}
    <p id="{inputId}-err" class="ca-nf__hint ca-nf__hint--error" role="alert">{error}</p>
  {:else if description}
    <p id="{inputId}-hint" class="ca-nf__hint">{description}</p>
  {/if}

  {#if onsave}
    <AutosaveStatus id="{inputId}-save" state={auto.state} onretry={() => void auto.save(value, true)} />
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* ── Root ──────────────────────────────────────────────────── */
    .ca-nf {
      display: flex;
      flex-direction: column;
      gap: var(--ca-nf-gap, var(--ca-field-gap, var(--ca-space-1)));
      width: var(--ca-field-width, auto);
      min-width: var(--ca-field-min-width, 0);
    }

    /* ── Label ─────────────────────────────────────────────────── */
    .ca-nf__label {
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
      line-height: var(--ca-nf-label-line-height, var(--ca-field-label-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-nf-label-tracking, var(--ca-field-label-tracking, inherit));
      user-select: none;
    }

    .ca-nf__req {
      color: var(--ca-field-required-color, var(--ca-semantic-error));
    }

    /* ── Wrap ──────────────────────────────────────────────────── */
    .ca-nf__wrap {
      display: inline-flex;
      align-items: stretch;
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      overflow: hidden;
      height: var(--ca-control-height);
    }

    .ca-nf--disabled .ca-nf__wrap { pointer-events: none; }

    /* ── Suffix: the unit companion shares the control row ─────── */
    .ca-nf__row {
      display: flex;
      align-items: stretch;
      gap: var(--ca-space-2);
    }

    .ca-nf__row > .ca-nf__wrap {
      flex: 1 1 auto;
      min-width: 0;
    }

    .ca-nf__suffix {
      display: flex;
      align-items: stretch;
      flex: 0 0 auto;
    }

    /* ── Buttons ───────────────────────────────────────────────── */
    .ca-nf__btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-space-7);
      margin: var(--ca-space-0-5);
      border-radius: var(--ca-radius-sm);
      background: none;
      border: none;
      cursor: pointer;
      color: var(--ca-text-secondary);
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color      var(--ca-paint-fast) var(--ca-ease-standard);
      flex-shrink: 0;
    }

    .ca-nf__btn:hover:not(:disabled) {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }

    .ca-nf__btn:disabled {
      color: var(--ca-text-disabled);
      cursor: not-allowed;
    }

    /* ── Input ─────────────────────────────────────────────────── */
    .ca-nf__input {
      flex: 1;
      min-width: 0;
      background: none;
      border: none;
      text-align: center;
      font-size: var(--ca-input-font-size);
      letter-spacing: var(--ca-nf-letter-spacing, var(--ca-input-letter-spacing, inherit));
      line-height: var(--ca-nf-line-height, var(--ca-input-line-height, inherit));
      color: var(--ca-text-primary);
      font-family: inherit;
      /* Hide native number spinners */
      -moz-appearance: textfield;
      appearance: textfield;
    }

    .ca-nf__input::-webkit-inner-spin-button,
    .ca-nf__input::-webkit-outer-spin-button {
      -webkit-appearance: none;
    }

    /* ── Helper / error text ───────────────────────────────────── */
    .ca-nf__hint {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-field-hint-color, var(--ca-text-secondary));
      margin: 0;
      line-height: var(--ca-nf-hint-leading, var(--ca-field-hint-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-nf-hint-tracking, var(--ca-field-hint-tracking, inherit));
    }

    .ca-nf__hint--error {
      color: var(--ca-semantic-error);
    }

    /* ── Size: sm ──────────────────────────────────────────────── */
    .ca-nf--sm .ca-nf__wrap {
      height: var(--ca-control-height-sm);
    }

    .ca-nf--sm .ca-nf__btn {
      width: var(--ca-space-7);
    }

    .ca-nf--sm .ca-nf__input {
      font-size: var(--ca-input-font-size-sm);
    }

    /* ── Size: lg (public forms; the height of a Button lg) ──── */
    .ca-nf--lg .ca-nf__wrap { height: var(--ca-field-height-lg, var(--ca-control-height-lg)); }
    .ca-nf--lg .ca-nf__input { font-size: max(var(--ca-input-font-floor), var(--ca-font-size-body1)); }
}
</style>
