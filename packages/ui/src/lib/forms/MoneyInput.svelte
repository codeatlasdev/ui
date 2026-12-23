<script lang="ts" generics="T extends number | null = number">
  import { untrack } from 'svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import '../components/field-button.css';
  import './money-input.css';
  import { useLocale } from '../i18n/index.js';
  import { forms } from '../i18n/groups/forms.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { parseAmountToCents, toFieldText } from './money.js';
  import { selectOnFocus } from './focus-select.js';
  import { erasedZero, fieldText, readField } from './money-field.js';
  import { clamp } from '../utils/math.js';
  import type { OnSave } from '../components/Autosave/autosave.svelte.js';
  import type { FormFieldAdornProps } from './types.js';

  interface Props extends FormFieldAdornProps {
    /** Amount in the currency's minor unit (integer). BRL: `123456` = R$ 1.234,56; JPY: `1234` = ¥1,234. */
    value?:         T;
    /**
     * The field can be empty: clearing it gives `null`, which is not zero. On by itself once `value` has been
     * `null`; set it for a saved amount that the person may clear.
     */
    nullable?:      boolean;
    /**
     * ISO 4217 code. Decimals (USD 2, JPY 0, BHD 3) come from `Intl`. Default `"BRL"`.
     */
    currency?:      string;
    /**
     * BCP 47 tag for separators and symbol placement. Default: the active i18n locale when
     * `currency` is set; `"pt-BR"` when it is not (so the BRL default keeps its format).
     */
    locale?:        string;
    min?:           number;
    max?:           number;
    allowNegative?: boolean;
    /**
     * A sign button after the input (`aria-pressed` while the amount is negative), for keypads
     * without a minus key. Default: on when `allowNegative` is set.
     */
    signToggle?:    boolean;
    /**
     * `"fill"` (default): digits shift in from the right, `123456` → R$ 1.234,56.
     * `"typed"`: the text is free while focused and read as an amount with the locale's
     * separators (`12,5` → R$ 12,50, `1.234` → R$ 1.234,00); formatted on blur.
     */
    entry?:         'fill' | 'typed';
    onchange?:      (cents: T) => void;
    /**
     * Saves on blur and Enter, with "Saving…", "Saved" or an error with "Try again" under the field; Escape
     * restores the saved amount. Resolve `false` (or throw) to refuse it: the typed text stays.
     */
    onsave?:        OnSave<T>;
  }

  let {
    value = $bindable(0 as T),
    nullable = false,
    min,
    max,
    allowNegative = false,
    signToggle,
    entry = 'fill',
    currency,
    locale,
    placeholder,
    onchange,
    onsave,
    ...rest
  }: Props = $props();

  const t = useMessages(forms);
  const activeLocale = useLocale();
  const opts = $derived({
    currency: currency ?? 'BRL',
    locale: locale ?? (currency ? activeLocale() : 'pt-BR'),
  });
  const shownPlaceholder = $derived(placeholder ?? toFieldText(0, opts));

  // Stays on after the first `null`: the typed amount must not take the empty state away.
  let sawNull = untrack(() => value) === null;
  const empties = () => nullable || sawNull;

  function bound(cents: number | null): number | null {
    if (cents === null) return null;
    return clamp(allowNegative ? cents : Math.abs(cents), min ?? Number.NEGATIVE_INFINITY, max ?? Number.POSITIVE_INFINITY);
  }

  /** What the current text means; a typed amount is held to the limits. */
  function read(raw: string): number | null {
    const cents = readField(raw, entry, empties(), opts);
    return entry === 'typed' ? bound(cents) : cents;
  }

  let text = $state(fieldText(bound(value), untrack(() => opts)));

  // External value changes (reset, programmatic set) refresh the display; an out-of-bounds
  // value is clamped back into `value`. `text` is read untracked: bind:value overwrites it
  // with the raw DOM string before `onInput` has updated `value`, and reacting to that
  // transient mismatch would reset what was typed. A currency/locale change always reformats
  // (the old text would parse to the same number but show the wrong symbol/separators).
  let formatKey = untrack(() => `${opts.locale}\u0000${opts.currency}`);
  $effect(() => {
    sawNull ||= value === null;
    const v = bound(value);
    if (v !== value) value = v as T;
    const key = `${opts.locale}\u0000${opts.currency}`;
    const changed = key !== formatKey;
    formatKey = key;
    if (changed || untrack(() => read(text)) !== v) {
      text = fieldText(v, opts);
    }
  });

  function emit(cents: number | null) {
    value = cents as T;
    onchange?.(cents as T);
  }

  function onInput(raw: string) {
    if (entry === 'typed') {
      // Free text while focused; `max`/`min` already hold for the bound value, the text follows on blur.
      emit(read(raw));
      return;
    }
    // Type-to-fill: digits shift in from the right. A "-" anywhere toggles negative.
    const digits = raw.replace(/\D/g, '');
    const negative = allowNegative && raw.includes('-');
    if (empties() && (digits === '' || erasedZero(raw, value, opts))) {
      text = negative ? '-' : '';
      return emit(null);
    }
    const cents = bound((negative ? -1 : 1) * Number(digits || 0));
    text = digits === '' && !negative ? '' : fieldText(cents, opts);
    emit(cents);
  }

  // A paste is an amount ("1.234,56", "12,5"), never a digit stream; text without a digit is
  // ignored. A typed field takes it as typed text, so it is only filtered here.
  function onPaste(e: ClipboardEvent) {
    const pasted = e.clipboardData?.getData('text') ?? '';
    if (!/\d/.test(pasted)) {
      e.preventDefault();
      return;
    }
    if (entry === 'typed') return;
    e.preventDefault();
    const cents = bound(parseAmountToCents(pasted, opts));
    text = fieldText(cents, opts);
    emit(cents);
  }

  const showSign = $derived(allowNegative && (signToggle ?? true));
  // A negative zero ("-R$ 0,00", after the toggle) has no negative value yet but shows the sign.
  const negativeShown = $derived((value ?? 0) < 0 || /^\s*[-−]/.test(text));

  function toggleSign() {
    // An empty field has no amount to negate: only the sign of what is typed next.
    if (value === null) {
      text = negativeShown ? '' : '-';
      return;
    }
    const cents = bound(-value) as number;
    // Zero has no sign to show: keep a leading "-" so the digits typed next come in negative.
    text = toFieldText(cents === 0 && !negativeShown ? -0 : cents, opts);
    emit(cents);
    // The button took no focus from the field, or took it after the blur saved the old sign.
    if (cents !== 0) field?.save();
  }

  const caret = selectOnFocus();
  let field = $state<ReturnType<typeof TextField>>();

  // Autosave writes the text back (Escape, a declined save): the amount follows it.
  $effect(() => {
    const raw = text;
    untrack(() => {
      if (!onsave) return;
      const cents = read(raw);
      if (cents !== value) emit(cents);
    });
  });

  /** `TextField` compares and saves text: it is formatted first, so one amount is one text. */
  function onKeydown(e: KeyboardEvent) {
    if (onsave && e.key === 'Enter') text = fieldText(value, opts);
  }

  function onBlur(e: FocusEvent) {
    caret.blur(e);
    text = fieldText(value, opts);
    rest.onblur?.(e);
  }
</script>

{#snippet signTrailing()}
  {@render rest.trailing?.()}
  <button
    type="button"
    class="ca-money__sign ca-x-field-button"
    aria-label={t().forms.moneyNegative}
    aria-pressed={negativeShown}
    disabled={rest.disabled || rest.readonly}
    onclick={toggleSign}
  ><span aria-hidden="true">±</span></button>
{/snippet}

<TextField
  bind:this={field}
  {...rest}
  trailing={showSign ? signTrailing : rest.trailing}
  inputmode={entry === 'typed' ? 'decimal' : 'numeric'}
  placeholder={shownPlaceholder}
  bind:value={text}
  oninput={onInput}
  onpaste={onPaste}
  onpointerdown={caret.press}
  onfocus={(e) => { caret.focus(e); rest.onfocus?.(e); }}
  onblur={onBlur}
  onkeydown={onKeydown}
  onsave={onsave && ((raw, signal) => onsave(read(raw) as T, signal))}
/>
