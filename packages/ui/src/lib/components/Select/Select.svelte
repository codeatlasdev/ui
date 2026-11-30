<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Autosave, type OnSave } from '../Autosave/autosave.svelte.js';
  import AutosaveStatus from '../Autosave/AutosaveStatus.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { select } from '../../i18n/groups/select.js';
  import { uid } from '../../utils/index.js';
  import { fieldWidth, type FieldWidth } from '../../utils/field-width.js';
  import type { FieldVariant } from '../../theme/components.js';
  import '../field-variant.css';
  import { createListbox } from '../../primitives/index.js';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  import { ChevronDown, Check } from '@lucide/svelte';
  import { common } from '../../i18n/groups/common.js';
  import '../field-optional.css';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  const t = useMessages(select, common);

  interface Option {
    value:     string;
    label:     string;
    /** Text of the closed trigger when this option is selected ("Queue of Ana" for "Ana"). Defaults to `label`. */
    triggerLabel?: string;
    disabled?: boolean;
    /** Section header this option sits under. Consecutive options with the same `group` share one `role="group"`; options without one render ungrouped. */
    group?:    string;
  }

  /**
   * Other attributes (`data-testid`, `id`, `title`, `aria-describedby`, `onfocus`) go to the trigger
   * `<button>`, the element that takes focus; `class` goes to the wrapper. An `id` replaces the generated
   * one (the label follows it) and `aria-describedby` is added to the hint or error reference.
   */
  interface Props extends Omit<HTMLButtonAttributes, 'value' | 'class' | 'children' | 'type' | 'name' | 'disabled' | 'onchange' | 'onclick' | 'onkeydown' | 'aria-label' | 'aria-labelledby' | 'aria-haspopup' | 'aria-expanded' | 'aria-controls' | 'aria-invalid'> {
    value?:        string;
    placeholder?:  string;
    options:       Option[];
    disabled?:     boolean;
    label?:        string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
    hideLabel?:    boolean;
    /** `full` (default) fills the row; `auto` and `fit` size to the content; any CSS length sets the width. Written to `--ca-field-width`, so a `Toolbar` sets it for every field inside. */
    width?:        FieldWidth;
    description?:  string;
    error?:        string;
    required?:     boolean;
    /** Shows "(optional)" after the label, as text in the accessible name (ignored with `required`, #1215). */
    optional?:     boolean;
    /** Native `name`: the selected value is part of `FormData` on a plain form submit. Nothing is sent while no option is selected. */
    name?:         string;
    size?:         'sm' | 'md';
    /** How the field is drawn: `outlined` (the style's own), `filled` or `underline`. Default follows the theme (`components.field.variant`). */
    variant?:         FieldVariant;
    /** Accessible name when there is no visible `label`. The trigger's name is this text followed by the current value, so it still contains the visible text. */
    'aria-label'?: string;
    /** Id(s) of the element(s) naming the select when there is no visible `label` (followed by the current value, like `aria-label`). */
    'aria-labelledby'?: string;
    class?:        string;
    onchange?:     (value: string) => void;
    /** Autosave (#1211): saves each choice, shows "Saving…", "Saved" or an error with "Try again" under the field, and keeps the choice when the save fails. Resolve `false` (or throw) to refuse it. */
    onsave?:       OnSave<string>;
  }

  let {
    value       = $bindable(),
    placeholder,
    options,
    disabled    = false,
    label,
    hideLabel   = false,
    width,
    description,
    error,
    required    = false,
    optional    = false,
    name,
    size        = 'md',
    variant,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    class: className = '',
    onchange,
    onsave,
    id: idProp,
    'aria-describedby': ariaDescribedby,
    ...rest
  }: Props = $props();

  const generatedId = uid('sel');
  const id = $derived(idProp ?? generatedId);
  const auto = new Autosave<string | undefined>(untrack(() => value), () => onsave as OnSave<string | undefined> | undefined);
  onDestroy(() => auto.destroy());
  // A value set from outside while no save is pending (data that loaded, a reset) is the new saved value.
  $effect(() => {
    const v = value;
    untrack(() => { if (auto.state !== 'saving') auto.saved = v; });
  });
  const describedBy = $derived(
    [error ? `${id}-err` : description ? `${id}-hint` : '', onsave ? `${id}-save` : '', ariaDescribedby ?? ''].filter(Boolean).join(' ') || undefined
  );

  // Consecutive options with the same `group` form one section; `i` stays the index into `options`,
  // which is what the listbox navigates, so headers (not options) are never highlighted or typed to.
  const sections = $derived.by(() => {
    const out: { key: number; group: string | undefined; items: { option: Option; i: number }[] }[] = [];
    options.forEach((option, i) => {
      const last = out[out.length - 1];
      if (last && last.group === option.group) last.items.push({ option, i });
      else out.push({ key: i, group: option.group, items: [{ option, i }] });
    });
    return out;
  });
  // `''` is a legitimate option value ("All"); only an unmatched/undefined value means "no selection".
  const selected = $derived(options.find(o => o.value === value));

  // No visible label: the name is the caller's text followed by the value shown in the trigger (WCAG 2.5.3,
  // label in name). Without either prop the placeholder (or the localized "Select") names it, as before.
  const namedBy = $derived(!label && (ariaLabelledby || ariaLabel));
  const fallbackName = $derived(namedBy ? undefined : (placeholder ?? t().select.placeholder));

  let open = $state(false);
  let trigger = $state<HTMLElement | null>(null);
  let list = $state<HTMLElement | null>(null);

  const listbox = createListbox({
    mode: 'activedescendant',
    items: () =>
      options.map((o, i) => ({
        id: `${id}-opt-${i}`,
        el: () => list?.querySelector<HTMLElement>(`#${CSS.escape(`${id}-opt-${i}`)}`),
        text: o.label,
        disabled: o.disabled,
      })),
    onSelect: (_item, i) => choose(options[i]),
  });

  function choose(option: Option | undefined) {
    if (!option || option.disabled) return;
    value = option.value;
    if (onsave) void auto.save(option.value);
    onchange?.(option.value);
    close();
  }

  function close(restoreFocus = true) {
    open = false;
    listbox.clear();
    if (restoreFocus) trigger?.focus({ preventScroll: true });
  }

  function openList() {
    if (disabled) return;
    open = true;
  }

  function onMounted(el: HTMLElement) {
    el.focus({ preventScroll: true });
    const at = options.findIndex((o) => o.value === value && !o.disabled);
    if (at >= 0) listbox.highlight(at);
    else listbox.first();
  }

  function onTriggerKeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) openList();
    }
  }

  function onListKeydown(e: KeyboardEvent) {
    if (e.key === 'Tab') return close(false);
    listbox.onkeydown(e);
  }
</script>

<div class="ca-sel {className}" class:ca-sel--sm={size === 'sm'} class:ca-sel--error={!!error} class:ca-sel--disabled={disabled} style:--ca-field-width={fieldWidth(width)} data-ca-field={variant} data-autosave={onsave ? auto.state : undefined}>
  {#if label}
    <label for={id} class="ca-sel__label" class:ca-sr-only={hideLabel}>
      {label}{#if required}<span class="ca-sel__req" aria-hidden="true"> *</span><span class="ca-sr-only"> ({t().select.required})</span>{/if}{#if optional && !required}{' '}<span class="ca-field-optional">({t().common.optional})</span>{/if}
    </label>
  {/if}

  {#if namedBy && !ariaLabelledby}<span id="{id}-name" hidden>{ariaLabel}</span>{/if}

  <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
  <button
    {...rest}
    type="button"
    {id}
    bind:this={trigger}
    class="ca-sel__trigger"
    {disabled}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls={open ? `${id}-list` : undefined}
    aria-label={label ? undefined : fallbackName}
    aria-labelledby={namedBy ? `${ariaLabelledby || `${id}-name`} ${id}-value` : undefined}
    aria-describedby={describedBy}
    aria-invalid={error ? 'true' : undefined}
    data-state={open ? 'open' : 'closed'}
    data-placeholder={selected ? undefined : ''}
    onclick={() => (open ? close() : openList())}
    onkeydown={onTriggerKeydown}
  >
    <span id="{id}-value" class="ca-sel__value" class:ca-sel__value--placeholder={!selected} title={selected ? (selected.triggerLabel ?? selected.label) : undefined}>
      {selected ? (selected.triggerLabel ?? selected.label) : (placeholder ?? t().select.placeholder)}
    </span>
    <span class="ca-sel__icon" aria-hidden="true">
      <ChevronDown size={14} strokeWidth={2} />
    </span>
  </button>
  {#if name && selected && !disabled}
    <input type="hidden" {name} value={selected.value} />
  {/if}
  {#if required}
    <!-- Native constraint validation for <form required>: blocks submit while nothing is selected and moves
         focus to the trigger. A selected `''` option ("All") counts as a selection, so the proxy is filled
         from `selected`, not from the raw value. The value itself goes through the hidden input above when `name` is set. -->
    <input
      class="ca-validity-proxy"
      tabindex="-1"
      aria-hidden="true"
      required
      value={selected ? '1' : ''}
      oninvalid={(e) => { e.preventDefault(); trigger?.focus(); }}
    />
  {/if}

  {#snippet optionRow(option: Option, i: number)}
    <!-- Keyboard is handled by the listbox container (aria-activedescendant); options are not tab stops. -->
    <!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
    <div
      id="{id}-opt-{i}"
      role="option"
      class="ca-sel__item"
      aria-selected={option.value === value}
      aria-disabled={option.disabled ? 'true' : undefined}
      data-disabled={option.disabled ? '' : undefined}
      data-highlighted={listbox.isHighlighted(i) ? '' : undefined}
      data-selected={option.value === value ? '' : undefined}
      onclick={() => choose(option)}
      onpointermove={() => !option.disabled && listbox.highlight(i)}
    >
      <span class="ca-sel__item-label">{option.label}</span>
      {#if option.value === value}
        <span class="ca-sel__check" aria-hidden="true">
          <Check size={14} strokeWidth={2.4} />
        </span>
      {/if}
    </div>
  {/snippet}

  <FloatingLayer
    anchor={trigger}
    {open}
    side="bottom"
    align="start"
    sideOffset={4}
    sameWidth
    bind:ref={list}
    id="{id}-list"
    role="listbox"
    tabindex={-1}
    aria-label={label ?? (ariaLabelledby ? undefined : ariaLabel) ?? placeholder ?? t().select.placeholder}
    aria-labelledby={!label && ariaLabelledby ? ariaLabelledby : undefined}
    class="ca-sel__content"
    onDismiss={(reason) => close(reason === 'escape')}
    onkeydown={onListKeydown}
    {onMounted}
  >
    {#each sections as section (section.key)}
      {#if section.group !== undefined}
        <div class="ca-sel__group" role="group" aria-labelledby="{id}-grp-{section.key}">
          <div id="{id}-grp-{section.key}" class="ca-sel__group-label">{section.group}</div>
          {#each section.items as item (item.option.value)}
            {@render optionRow(item.option, item.i)}
          {/each}
        </div>
      {:else}
        {#each section.items as item (item.option.value)}
          {@render optionRow(item.option, item.i)}
        {/each}
      {/if}
    {/each}
  </FloatingLayer>

  {#if error}
    <p id="{id}-err" class="ca-sel__hint ca-sel__hint--error" role="alert">{error}</p>
  {:else if description}
    <p id="{id}-hint" class="ca-sel__hint">{description}</p>
  {/if}
  {#if onsave}
    <AutosaveStatus id="{id}-save" state={auto.state} onretry={() => void auto.save(value, true)} />
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* ── Root ──────────────────────────────────────────────────── */
    .ca-sel {
      display: flex;
      flex-direction: column;
      gap: var(--ca-sel-gap, var(--ca-field-gap, var(--ca-space-1)));
      width: var(--ca-field-width, 100%);
      min-width: var(--ca-field-min-width, 0);
    }

    /* ── Label ─────────────────────────────────────────────────── */
    .ca-sel__label {
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
      line-height: var(--ca-sel-label-line-height, var(--ca-field-label-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-sel-label-tracking, var(--ca-field-label-tracking, inherit));
      user-select: none;
    }

    .ca-sel__req {
      color: var(--ca-field-required-color, var(--ca-semantic-error));
    }

    /* ── Trigger ───────────────────────────────────────────────── */
    :global(.ca-sel__trigger) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-2);
      height: var(--ca-control-height);
      padding: 0 var(--ca-space-2-5);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      background: var(--ca-field-bg);
      border: var(--ca-field-border-width, var(--ca-border-width)) solid var(--ca-field-border-color);
      box-shadow: var(--ca-field-shadow);
      cursor: pointer;
      font-family: var(--ca-font-sans);
      font-size: var(--ca-input-font-size);
      letter-spacing: var(--ca-sel-letter-spacing, var(--ca-input-letter-spacing, inherit));
      line-height: var(--ca-sel-line-height, var(--ca-input-line-height, inherit));
      color: var(--ca-text-primary);
      width: 100%;
      outline: none;
      transition:
        border-color var(--ca-paint-fast) var(--ca-ease-standard),
        box-shadow   var(--ca-paint-fast) var(--ca-ease-standard);
    }

    @media (pointer: coarse) {
      :global(.ca-sel__trigger) {
        height: auto;
        min-height: var(--ca-touch-target);
      }
    }

    :global(.ca-sel__trigger:hover):not(:disabled) {
      border-color: var(--ca-outline-strong);
    }

    :global(.ca-sel__trigger:focus-visible),
    :global(.ca-sel__trigger[data-state='open']) {
      border-color: var(--ca-focus-ring);
      box-shadow: 0 0 0 var(--ca-border-width-focus) var(--ca-focus-ring);
    }

    :global(.ca-sel__trigger[aria-invalid='true']) {
      border-color: var(--ca-semantic-error);
      box-shadow: 0 0 0 var(--ca-border-width-focus) color-mix(in oklab, var(--ca-semantic-error) 18%, transparent);
    }

    /* One edge per control: focus in error keeps the error border, halo turns solid (#1349). */
    :global(.ca-sel__trigger[aria-invalid='true']:focus-visible),
    :global(.ca-sel__trigger[aria-invalid='true'][data-state='open']) {
      box-shadow: 0 0 0 var(--ca-border-width-focus) var(--ca-semantic-error);
    }

    @media (forced-colors: active) {
      :global(.ca-sel__trigger:focus-visible) { outline: 2px solid Highlight; }
    }

    :global(.ca-sel__trigger:disabled) {
      background: var(--ca-action-disabled-bg);
      border-color: var(--ca-outline-default);
      color: var(--ca-text-disabled);
      cursor: not-allowed;
    }

    .ca-sel__value {
      flex: 1;
      text-align: left;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ca-sel__value--placeholder {
      color: var(--ca-text-secondary);
    }

    .ca-sel__icon {
      display: flex;
      align-items: center;
      color: var(--ca-text-hint);
      flex-shrink: 0;
    }

    /* ── Dropdown content ──────────────────────────────────────── */
    :global(.ca-sel__content) {
      min-width: var(--ca-anchor-width);
      max-height: 280px;
      overflow-y: auto;
      background: var(--ca-surface-floating, var(--ca-surface-overlay));
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      /* A multi-row panel follows the control radius but never past --ca-radius-lg: a pill theme would turn it
         into a stadium that clips the first and last options (#921). The default (md) is unchanged. */
      border-radius: min(var(--ca-radius-control), var(--ca-radius-lg));
      box-shadow: var(--ca-shadow-lg);
      padding: var(--ca-space-1);
      outline: none;
    }

    :global(.ca-sel__group-label) {
      padding: var(--ca-space-1-5) var(--ca-space-2-5) var(--ca-space-1);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-secondary);
      user-select: none;
    }

    :global(.ca-sel__item) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-2);
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      border-radius: var(--ca-radius-sm);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
      cursor: pointer;
      user-select: none;
      outline: none;
    }

    :global(.ca-sel__item[data-highlighted]) {
      background: var(--ca-action-hover);
    }

    :global(.ca-sel__item[data-disabled]) {
      color: var(--ca-text-disabled);
      cursor: not-allowed;
    }

    :global(.ca-sel__item[data-selected]) {
      color: var(--ca-brand-text);
      font-weight: var(--ca-font-weight-medium);
    }

    .ca-sel__item-label {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ca-sel__check {
      color: var(--ca-brand-text);
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }

    /* ── Hint / error ──────────────────────────────────────────── */
    .ca-sel__hint {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-field-hint-color, var(--ca-text-secondary));
      margin: 0;
      line-height: var(--ca-sel-hint-leading, var(--ca-field-hint-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-sel-hint-tracking, var(--ca-field-hint-tracking, inherit));
    }

    .ca-sel__hint--error {
      color: var(--ca-semantic-error);
    }

    /* ── Size: sm ──────────────────────────────────────────────── */
    .ca-sel--sm :global(.ca-sel__trigger) {
      height: var(--ca-control-height-sm);
      padding: 0 var(--ca-space-2);
      font-size: var(--ca-input-font-size-sm);
    }

    .ca-validity-proxy {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }
}
</style>
