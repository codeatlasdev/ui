<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack, type Snippet } from 'svelte';
  import { Check } from '@lucide/svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { focusTextField } from '../actions/autofocus.js';
  import { choiceKeyAction, filterOptions } from './step-logic.js';
  import type { StepChoice } from './step-form.svelte.js';
  const t = useMessages(stepWizard);

  /**
   * ChoiceList: one answer out of a few, by keyboard or tap, with no scroll of its own.
   * 8 options per page with "Show more (N left)"; with more options than a page a filter field appears
   * (accent- and case-insensitive). ↑↓ move with wrap, Home/End, Enter picks, 1-9 pick that position while the
   * filter is empty, a letter filters, Esc clears the filter. An unavailable option is shown but never
   * focused or picked. State (filter, page, highlight) belongs to this list: render it with a `{#key}` per step.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'autofocus' | 'class'> {
    options: readonly StepChoice[];
    /** The chosen option's `value`: it starts highlighted and carries `aria-selected`. */
    value?: string;
    /** Called when an option is picked (tap, Enter or a digit). */
    onpick: (value: string) => void;
    /** Accessible name of the list. Give this or `labelledby`. */
    label?: string;
    labelledby?: string;
    describedby?: string;
    invalid?: boolean;
    /** Options per page. @default 8 */
    pageSize?: number;
    /** Focus the field on mount (a touch screen only when the keyboard was primed, like the other fields). @default false */
    autofocus?: boolean;
    /** Replaces the content of an option (a card with media): the label and hint are yours to draw. */
    option?: Snippet<[StepChoice]>;
    class?: string;
  }

  let {
    options,
    value,
    onpick,
    label,
    labelledby,
    describedby,
    invalid = false,
    pageSize = 8,
    autofocus = false,
    option,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const listId = `${uid}-list`;
  const optId = (i: number) => `${uid}-opt-${i}`;

  let filter = $state('');
  let shown = $state(untrack(() => pageSize));
  let highlighted = $state(-1);
  let input = $state<HTMLInputElement | null>(null);
  let list = $state<HTMLElement | null>(null);

  const filterable = $derived(options.length > pageSize);
  const matches = $derived(filterable ? filterOptions(options, filter) : [...options]);
  const visible = $derived(matches.slice(0, shown));
  const left = $derived(matches.length - visible.length);
  const enabled = $derived(visible.map((o) => !o.unavailable));

  // Start on the chosen option, else the first one that can be chosen.
  $effect.pre(() => {
    if (highlighted >= 0) return;
    const chosen = visible.findIndex((o) => o.value === value && !o.unavailable);
    highlighted = chosen >= 0 ? chosen : enabled.indexOf(true);
  });

  $effect(() => {
    if (!autofocus) return;
    if (input) focusTextField(input);
    else list?.focus({ preventScroll: true });
  });

  function setFilter(text: string) {
    filter = text;
    shown = pageSize;
    highlighted = -1;
  }

  function move(index: number) {
    highlighted = index;
    document.getElementById(optId(index))?.scrollIntoView({ block: 'nearest' });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    const action = choiceKeyAction({
      key: e.key,
      ctrl: e.ctrlKey,
      meta: e.metaKey,
      alt: e.altKey,
      highlighted,
      enabled,
      filter,
      filterable,
    });
    if (action.kind === 'none') return;
    e.preventDefault();
    e.stopPropagation();
    if (action.kind === 'highlight') move(action.index);
    else if (action.kind === 'filter') setFilter(action.text);
    else onpick(visible[action.index].value);
  }

  const activedescendant = $derived(highlighted >= 0 && highlighted < visible.length ? optId(highlighted) : undefined);
</script>

<div {...rest} class="ca-choice {className}">
  {#if filterable}
    <input
      bind:this={input}
      type="text"
      role="combobox"
      class="ca-choice__filter"
      autocomplete="off"
      value={filter}
      placeholder={t().stepWizard.filter}
      aria-label={t().stepWizard.filter}
      aria-controls={listId}
      aria-expanded="true"
      aria-autocomplete="list"
      aria-activedescendant={activedescendant}
      oninput={(e) => setFilter((e.currentTarget as HTMLInputElement).value)}
      {onkeydown}
    />
  {/if}
  <!-- Focus lives on the list itself when there is no filter field: arrows move `aria-activedescendant`. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    id={listId}
    role="listbox"
    class="ca-choice__list"
    tabindex={filterable ? -1 : 0}
    bind:this={list}
    aria-label={label}
    aria-labelledby={label ? undefined : labelledby}
    aria-describedby={describedby}
    aria-invalid={invalid ? 'true' : undefined}
    aria-activedescendant={filterable ? undefined : activedescendant}
    {onkeydown}
  >
    {#each visible as opt, i (opt.value)}
      {@const selected = opt.value === value}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
      <div
        id={optId(i)}
        role="option"
        class="ca-choice__option"
        aria-selected={selected}
        aria-disabled={opt.unavailable ? 'true' : undefined}
        data-highlighted={highlighted === i ? '' : undefined}
        data-selected={selected ? '' : undefined}
        data-unavailable={opt.unavailable ? '' : undefined}
        onclick={() => { if (!opt.unavailable) onpick(opt.value); }}
        onpointermove={() => { if (!opt.unavailable) highlighted = i; }}
      >
        {#if i < 9}<span class="ca-choice__num" aria-hidden="true">{i + 1}</span>{/if}
        {#if option}
          {@render option(opt)}
        {:else}
          <span class="ca-choice__text">
            <span class="ca-choice__label">{opt.label}</span>
            {#if opt.hint}<span class="ca-choice__hint">{opt.hint}</span>{/if}
          </span>
        {/if}
        {#if opt.unavailable}
          <span class="ca-choice__badge ca-choice__badge--off">{t().stepWizard.unavailable}</span>
        {:else if opt.badge}
          <span class="ca-choice__badge">{opt.badge}</span>
        {/if}
        {#if selected}<Check size={18} class="ca-choice__check" aria-hidden="true" />{/if}
      </div>
    {/each}
  </div>
  {#if matches.length === 0}
    <p class="ca-choice__empty" role="status">{t().stepWizard.noResults(filter)}</p>
  {/if}
  {#if left > 0}
    <button type="button" class="ca-choice__more" onclick={() => { shown += pageSize; }}>
      {t().stepWizard.showMore(left)}
    </button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-choice {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      min-width: 0;
    }

    .ca-choice__filter {
      width: 100%;
      box-sizing: border-box;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      border: var(--ca-field-border-width, var(--ca-border-width)) solid var(--ca-field-border-color);
      background: var(--ca-field-bg);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-input-font-size);
    }

    .ca-choice__list {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1-5);
      border-radius: var(--ca-radius-md);
    }

    .ca-choice__option {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      min-height: var(--ca-touch-target);
      box-sizing: border-box;
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-raised, var(--ca-field-bg));
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body1);
      cursor: pointer;
      transition: background var(--ca-paint-fast) var(--ca-ease-standard), border-color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-choice__option[data-highlighted] {
      background: var(--ca-action-hover);
      border-color: var(--ca-focus-ring);
    }
    .ca-choice__option[data-selected] {
      border-color: var(--ca-brand-main);
    }
    .ca-choice__option[data-unavailable] {
      color: var(--ca-text-secondary);
      background: var(--ca-action-disabled-bg);
      cursor: not-allowed;
    }

    .ca-choice__num {
      flex: none;
      min-width: 1.5em;
      text-align: center;
      font-size: var(--ca-font-size-caption);
      font-variant-numeric: tabular-nums;
      color: var(--ca-text-secondary);
    }
    .ca-choice__text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .ca-choice__label { overflow-wrap: anywhere; }
    .ca-choice__hint {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-choice__badge {
      flex: none;
      padding: var(--ca-space-0-5) var(--ca-space-2);
      border-radius: var(--ca-radius-pill);
      font-size: var(--ca-font-size-caption);
      background: var(--ca-surface-sunken);
      color: var(--ca-text-secondary);
    }
    :global(.ca-choice__check) {
      flex: none;
      color: var(--ca-brand-text);
    }

    .ca-choice__empty {
      margin: 0;
      padding: var(--ca-space-4) var(--ca-space-2);
      text-align: center;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
    }

    .ca-choice__more {
      min-height: var(--ca-touch-target);
      border: var(--ca-border-width) dashed var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-brand-text);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      cursor: pointer;
    }
    .ca-choice__more:hover { background: var(--ca-action-hover); }

    @media (forced-colors: active) {
      .ca-choice__option[data-highlighted] { outline: var(--ca-border-width-strong) solid Highlight; }
      .ca-choice__option[data-selected] { border-color: Highlight; }
    }
}
</style>
