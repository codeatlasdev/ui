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
  import { add, affixesOf, decimalOf, parseNumber } from './number-text.js';
  import { stepRepeat } from './step-repeat.js';
  import '../field-optional.css';
  import '../field-ring.css';
  import './number-field.css';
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
    /** The step of Shift with a step button or arrow, and of Page Up / Page Down. @default `step * 10` */
    largeStep?:   number;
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
    largeStep,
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
  // Text that is not one number stays as typed, with the number it replaced gone (#2845).
  const read = (text: string) => parseNumber(text, locale, affixesOf(formatter));
  const unread = $derived(!!locale && draft !== null && read(draft) === undefined);
  let invalid = $state(false);
  const shownError = $derived(error ?? (invalid && unread ? t().numberField.invalid : undefined));
  /** The number before this edit: what a field that cannot be empty keeps. */
  let before: number | null = null;
  // A number set from outside (a reset) replaces the text it could not read.
  let typed: number | null = untrack(() => value);
  $effect.pre(() => {
    const v = value;
    untrack(() => { if (v !== typed) { draft = null; typed = v; } });
  });
  // Text mode: a native number input cannot take a decimal comma in an English browser (#1209), so the
  // field is a text input that is a spinbutton of its own (`onkeydown` steps it).
  const mode = $derived(locale
    ? { type: 'text', inputmode: 'decimal', autocomplete: 'off', role: 'spinbutton', value: shown,
        'aria-valuenow': value ?? undefined, 'aria-valuemin': min, 'aria-valuemax': max } as const
    : { type: 'number', value: value ?? '', min, max, step } as const);

  const bound = (n: number) => clamp(n, min ?? Number.NEGATIVE_INFINITY, max ?? Number.POSITIVE_INFINITY);

  function set(next: number | null) {
    if (next === value || (next === null && !nullable)) return;
    value = typed = next;
    onchange?.(next);
  }

  const auto = new Autosave<number | null>(untrack(() => value), () => onsave, (v) => {
    draft = null;
    set(v);
  });
  const save = (retry?: boolean) => { if (onsave && !unread) void auto.save(value, retry); };
  onDestroy(() => auto.destroy());
  // A value set from outside while nobody is editing is the new saved value.
  $effect(() => {
    const v = value;
    untrack(() => { if (!focused && !holding && !unread && auto.state !== 'saving') auto.saved = v; });
  });

  /** One step, clamped to min/max (an empty field steps to 0); `false` when nothing moved. */
  function move(by: number): boolean {
    if (disabled) return false;
    const was = value;
    draft = null;
    set(bound(value == null ? 0 : add(value, by)));
    return value !== was;
  }
  const amount = (large: boolean) => (large ? (largeStep ?? step * 10) : step);

  /** A step button leaves the input unfocused: no blur or Enter follows, so it saves by itself, after the release. */
  /** While a hold steps, the number is not saved yet. */
  let holding = false;
  const repeat = stepRepeat(() => { holding = false; save(); });
  onDestroy(repeat.stop);
  function press(e: MouseEvent, sign: 1 | -1) {
    if (repeat.held(e)) return;
    move(sign * amount(e.shiftKey));
    save();
  }
  const hold = (e: PointerEvent, sign: 1 | -1) => repeat.down(e, () => { holding = true; return move(sign * amount(e.shiftKey)); });

  function handleInput(e: Event) {
    const el = e.target as HTMLInputElement;
    if (locale) {
      draft = el.value;
      const n = read(el.value);
      set(n === undefined ? (nullable ? null : before) : n);
      // A native form is not sent with text that is no number.
      el.setCustomValidity(n === undefined ? t().numberField.invalid : '');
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
    invalid = unread;
    if (invalid) return;
    draft = null;
    el.setCustomValidity('');
    if (value != null) set(bound(value));
    // The input keeps its own text: an emptied, half-typed or clamped one shows the value again.
    if (locale) el.value = shown;
    else if (el.validity.badInput || (el.value === '' ? value != null : Number(el.value) !== value)) el.value = String(value ?? '');
  }

  /** Leaving the field. */
  function commit(e: FocusEvent) {
    focused = false;
    settle(e.target as HTMLInputElement);
    save();
  }

  function onkeydown(e: KeyboardEvent) {
    const el = e.currentTarget as HTMLInputElement;
    if (e.key === 'Enter') {
      settle(el);
      save();
    } else if (onsave && e.key === 'Escape' && (value !== auto.saved || auto.state !== 'idle' || unread || (!nullable && el.value === ''))) {
      // Escape undoes the edit first; only an unchanged field lets the key reach a dialog behind it.
      e.preventDefault();
      e.stopPropagation();
      draft = null;
      set(auto.revert());
      settle(el);
    }
    // Shift+arrow and Page Up / Down take the large step, in both modes.
    const page = e.key === 'PageUp' || e.key === 'PageDown';
    if (page || (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) {
      e.preventDefault();
      move((e.key.endsWith('Up') ? 1 : -1) * amount(true));
      return;
    }
    if (!locale) return;
    const keys: Record<string, () => void> = {
      ArrowUp: () => move(step),
      ArrowDown: () => move(-step),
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
  class={['ca-nf', className, { 'ca-nf--sm': size === 'sm', 'ca-nf--lg': size === 'lg', 'ca-nf--error': !!shownError, 'ca-nf--disabled': disabled }]}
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
  <div class={['ca-nf__wrap', { 'ca-nf__wrap--focused': focused, 'ca-nf__wrap--error': !!shownError }]} data-ca-field-ring={fieldBox({ error: shownError, disabled })}>
    {#if steppers}
      <button
        type="button"
        class="ca-nf__btn"
        aria-label={t().numberField.decrease}
        disabled={disabled || atMin}
        onclick={(e) => press(e, -1)}
        onpointerdown={(e) => hold(e, -1)}
        oncontextmenu={(e) => e.preventDefault()}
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
      aria-describedby={[shownError ? `${inputId}-err` : description ? `${inputId}-hint` : '', onsave ? `${inputId}-save` : ''].filter(Boolean).join(' ') || undefined}
      aria-invalid={shownError || auto.state === 'error' ? 'true' : undefined}
      onfocus={() => { focused = true; before = value; }}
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
        onclick={(e) => press(e, 1)}
        onpointerdown={(e) => hold(e, 1)}
        oncontextmenu={(e) => e.preventDefault()}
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

  {#if shownError}
    <p id="{inputId}-err" class="ca-nf__hint ca-nf__hint--error" role="alert">{shownError}</p>
  {:else if description}
    <p id="{inputId}-hint" class="ca-nf__hint">{description}</p>
  {/if}

  {#if onsave}
    <AutosaveStatus id="{inputId}-save" state={auto.state} onretry={() => save(true)} />
  {/if}
</div>
