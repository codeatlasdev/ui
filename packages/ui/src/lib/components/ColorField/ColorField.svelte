<script lang="ts">
  import { safeColor } from '../../utils/safe-color.js';
  import { Pipette } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import TextField from '../TextField/TextField.svelte';
  import Popover from '../Popover/Popover.svelte';
  import ColorPicker from '../ColorPicker/ColorPicker.svelte';
  import { uid } from '../../utils/index.js';
  import { fieldWidth, type FieldWidth } from '../../utils/field-width.js';
  import type { FieldVariant } from '../../theme/field-tokens.js';
  import { contrast, formatOklch, parseColorInput, wcagLevel } from '../../utils/color.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { colorField } from '../../i18n/groups/colorField.js';
  const t = useMessages(colorField);

  /**
   * ColorField: a color input for theme and brand work.
   *
   *   <ColorField label="Brand" bind:value={brand} against="#ffffff" />
   *
   * The swatch at the start of the field is the picker: it shows the committed color and opens the native
   * color picker. The text accepts `#rgb`, `#rrggbb`, `rgb()`, `oklch()` and `color-mix()`. `value` is
   * whatever the user committed, as typed, so an `oklch()` stays `oklch()`; `format` only decides what the
   * pickers write back. Where the browser has an eyedropper (`EyeDropper`), a button at the end samples any
   * pixel on screen. With `against` the field shows the WCAG contrast of the color on that background, with
   * the level it reaches (pass `foreground` to measure the color as text on it, or leave it to measure it as
   * the fill). With `picker` the swatch opens a `ColorPicker` in a Popover (OKLCH area, hue, opacity with
   * `alpha`, `swatches`) instead of the native picker; the contrast readout stays here.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'class' | 'onchange'> {
    label: string;
    /** Committed color as a CSS string. Invalid input never reaches it. */
    value?: string;
    /** What the native picker writes: `hex` (default) or `oklch`. */
    format?: 'hex' | 'oklch';
    /** Background to measure contrast against (any CSS color). Omit to hide the readout. */
    against?: string;
    /** Role of `value` in the contrast pair: `text` (value on `against`) or `fill` (against on value). @default "text" */
    role?: 'text' | 'fill';
    /** Minimum ratio that counts as passing. 4.5 for text, 3 for UI parts. @default 4.5 */
    minRatio?: number;
    /** Open a `ColorPicker` in a Popover from the swatch instead of the native picker. Writes in `format`. @default false */
    picker?: boolean;
    /** With `picker`: adds the opacity slider, so `value` can carry alpha. @default false */
    alpha?: boolean;
    /** With `picker`: colors to pick from. */
    swatches?: string[];
    description?: string;
    /** `full`, `auto`, `fit` or a CSS length (`--ca-field-width`). Default: the width its content needs. */
    width?: FieldWidth;
    /** `outlined`, `filled` or `underline`; default follows the theme. */
    variant?: FieldVariant;
    disabled?: boolean;
    class?: string;
    onchange?: (value: string) => void;
  }

  let {
    label,
    value = $bindable('#000000'),
    format = 'hex',
    against,
    role = 'text',
    minRatio = 4.5,
    picker = false,
    alpha = false,
    swatches,
    description,
    width,
    variant,
    disabled = false,
    class: className = '',
    onchange,
    ...rest
  }: Props = $props();

  const id = uid('cf');
  let text = $state('');
  let editing = $state(false);
  let error = $state('');

  $effect(() => {
    if (!editing) text = value;
  });

  const parsed = $derived(parseColorInput(value));
  /** Always a `#rrggbb` for the native picker, which only speaks hex. */
  const pickerHex = $derived(parsed?.hex ?? '#000000');

  const ratio = $derived(
    against ? (role === 'text' ? contrast(value, against) : contrast(against, value)) : null
  );
  const level = $derived(ratio === null ? null : wcagLevel(ratio));
  const passes = $derived(ratio !== null && ratio >= minRatio);

  function commit(next: string) {
    const p = parseColorInput(next);
    if (!p) {
      error = t().colorField.invalid;
      return;
    }
    error = '';
    editing = false;
    // Keep the user's own notation (`oklch()` stays `oklch()`); a bare `rrggbb` gets its `#`.
    const out = /^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(next.trim()) ? p.hex : next.trim();
    text = out;
    if (out === value) return;
    value = out;
    onchange?.(out);
  }

  function pick(e: Event) {
    const hex = (e.target as HTMLInputElement).value;
    const p = parseColorInput(hex);
    commit(format === 'oklch' && p ? formatOklch(p.oklch) : hex);
  }

  // The eyedropper exists in Chromium browsers only; it is detected after mount so the server and the
  // first client render agree.
  type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };
  let eyeDropper = $state<EyeDropperCtor | null>(null);
  $effect(() => {
    eyeDropper = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper ?? null;
  });
  async function sample() {
    if (!eyeDropper) return;
    try {
      const { sRGBHex } = await new eyeDropper().open();
      const p = parseColorInput(sRGBHex);
      commit(format === 'oklch' && p ? formatOklch(p.oklch) : sRGBHex);
    } catch {
      // Escape closes the eyedropper with an AbortError: nothing was picked.
    }
  }
</script>

{#snippet swatch()}
  <span class="ca-color-field__swatch" style="--ca-color-field-fill:{parsed?.css ?? safeColor(value, 'ColorField')}"></span>
{/snippet}

{#snippet sampler()}
  <button
    type="button"
    class="ca-color-field__eyedropper"
    aria-label={t().colorField.sample(label)}
    {disabled}
    onclick={sample}
  >
    <Pipette size={16} aria-hidden="true" />
  </button>
{/snippet}

<div {...rest} class="ca-color-field {className}" data-disabled={disabled ? '' : undefined} style:--ca-field-width={fieldWidth(width)}>
  <TextField
    trailing={eyeDropper ? sampler : undefined}
    size="sm"
    {variant}
    {label}
    {disabled}
    {description}
    {error}
    spellcheck={false}
    autocomplete="off"
    bind:value={text}
    oninput={() => {
      editing = true;
      error = '';
    }}
    onchange={commit}
    onblur={() => {
      if (editing && parseColorInput(text)) commit(text);
      else if (editing && text.trim() === '') {
        editing = false;
        text = value;
      }
    }}
  >
    {#snippet prefix()}
      {#if picker}
        <Popover side="bottom" align="start" class="ca-color-field__popover">
          {#snippet triggerChild(props)}
            <button type="button" class="ca-color-field__pick" {disabled} {...props}>
              {@render swatch()}
              <span class="ca-sr-only">{t().colorField.pick(label)}</span>
            </button>
          {/snippet}
          <ColorPicker
            {label}
            {format}
            {alpha}
            {swatches}
            value={parsed ? value : pickerHex}
            onchange={commit}
          />
        </Popover>
      {:else}
        <label class="ca-color-field__pick" data-ca-ring for="{id}-native">
          {@render swatch()}
          <span class="ca-sr-only">{t().colorField.pick(label)}</span>
          <input
            id="{id}-native"
            type="color"
            class="ca-color-field__native"
            {disabled}
            {@attach (el: HTMLInputElement) => void (el.value = pickerHex) /* hydration empties a `value` attribute, and Chrome reports it */}
            oninput={pick}
          />
        </label>
      {/if}
    {/snippet}
  </TextField>
  {#if ratio !== null && level}
    <p class="ca-color-field__contrast" data-pass={passes ? '' : undefined} data-level={level}>
      <span class="ca-color-field__ratio">{ratio.toFixed(1)}:1</span>
      <span class="ca-color-field__level">{passes ? t().colorField.pass(level) : t().colorField.fail(minRatio)}</span>
    </p>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-color-field) {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
      width: var(--ca-field-width, auto);
      min-width: 0;
    }

    /* The swatch is the color itself, large enough to read at a glance. An inset ring in the control
       outline keeps a color close to the field background visible. */
    :global(.ca-color-field__swatch) {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      border-radius: inherit;
      background: var(--ca-color-field-fill);
      box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-control);
    }

    /* The field's start slot holds the picker with no addon fill, divider or clip (it would cut the swatch's focus
       ring). One class more than the rules of TextField: same layer, and which file loads last is up to the app. */
    :global(.ca-color-field .ca-tf .ca-tf__wrap) {
      overflow: visible;
    }
    :global(.ca-color-field .ca-tf .ca-tf__addon.ca-tf__addon--prefix) {
      padding-inline: var(--ca-space-1-5) var(--ca-space-0-5);
      background: transparent;
      box-shadow: none;
    }

    :global(.ca-color-field__pick) {
      position: relative;
      display: block;
      flex-shrink: 0;
      padding: 0;
      border: 0;
      inline-size: var(--ca-color-field-swatch-size, var(--ca-space-6));
      block-size: var(--ca-color-field-swatch-size, var(--ca-space-6));
      border-radius: var(--ca-radius-sm);
      background: transparent;
      --ca-focus-offset: var(--ca-space-0-5);
      transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
    }
    :global(.ca-color-field__pick:hover) {
      transform: scale(1.08);
    }
    @media (prefers-reduced-motion: reduce) {
      :global(.ca-color-field__pick) {
        transition: none;
      }
    }

    /* The native input fills the swatch and is invisible but real: keyboard, screen readers and the
       OS picker all reach it; the ring is drawn on the swatch (`data-ca-ring`). */
    :global(.ca-color-field__native) {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      opacity: 0;
      cursor: pointer;
    }
    :global(.ca-color-field[data-disabled] .ca-color-field__pick) {
      filter: grayscale(1);
      transform: none;
    }
    :global(.ca-color-field[data-disabled] .ca-color-field__native) {
      cursor: not-allowed;
    }

    :global(.ca-color-field__eyedropper) {
      display: grid;
      place-items: center;
      inline-size: var(--ca-space-7);
      block-size: var(--ca-space-7);
      margin-inline-end: calc(var(--ca-space-1) * -1);
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-hint);
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    :global(.ca-color-field__eyedropper:hover) {
      color: var(--ca-text-primary);
      background: var(--ca-action-hover);
    }
    :global(.ca-color-field__eyedropper:disabled) {
      color: var(--ca-text-disabled);
      background: transparent;
    }

    /* Color notation reads better in mono: digits line up and `0`/`O` never mix. */
    :global(.ca-color-field .ca-tf .ca-tf__input) {
      font-family: var(--ca-font-mono);
      font-variant-numeric: tabular-nums;
    }

    :global(.ca-color-field__popover) {
      inline-size: var(--ca-color-field-popover-width, calc(var(--ca-space-16) * 4));
      max-inline-size: calc(100vw - var(--ca-space-4));
    }

    :global(.ca-color-field__contrast) {
      display: flex;
      align-items: baseline;
      gap: var(--ca-space-2);
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    :global(.ca-color-field__ratio) {
      font-family: var(--ca-font-mono);
      font-variant-numeric: tabular-nums;
      color: var(--ca-text-primary);
    }
    /* The state is spelled out in words, never color alone (WCAG 1.4.1). */
    :global(.ca-color-field__contrast:not([data-pass]) .ca-color-field__level) {
      color: var(--ca-semantic-error);
      font-weight: var(--ca-font-weight-semibold);
    }
}
</style>
