<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onDestroy, untrack } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { focusTextField } from '../actions/autofocus.js';
  import { searchEnterAction, type SearchSuggestion } from './step-logic.js';
  const t = useMessages(stepWizard);

  /** What a search step answers: a suggestion that was chosen, or the text typed as a new entry. */
  export interface StepSearchEntry {
    value: string;
    label: string;
    /** `true` when the person typed it instead of choosing a suggestion. */
    isNew?: boolean;
  }

  /**
   * StepSearch: a search that never guesses. The text typed is always offered as a new entry; Enter uses a
   * suggestion only when it was highlighted or its exact name was typed (accent, case and spaces ignored; a
   * document by its digits). While a request is pending Enter waits for the answer, and an answer to an older
   * text is never used.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onselect' | 'placeholder' | 'autofocus' | 'class'> {
    /** The suggestions for a text. Receives an abort signal: a replaced query is aborted. */
    search: (query: string, context: { signal: AbortSignal }) => Promise<SearchSuggestion[]>;
    /** The entry chosen before (shown again when the step is revisited). */
    value?: StepSearchEntry | null;
    /** Called with the suggestion chosen or the text typed. */
    onselect: (entry: StepSearchEntry) => void;
    label?: string;
    labelledby?: string;
    describedby?: string;
    invalid?: boolean;
    placeholder?: string;
    /** Milliseconds to wait after the last key before asking. @default 250 */
    debounce?: number;
    autofocus?: boolean;
    class?: string;
  }

  let {
    search,
    value = null,
    onselect,
    label,
    labelledby,
    describedby,
    invalid = false,
    placeholder,
    debounce = 250,
    autofocus = false,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const listId = `${uid}-list`;
  const optId = (i: number) => `${uid}-opt-${i}`;

  let query = $state(untrack(() => value?.label ?? ''));
  let suggestions = $state<SearchSuggestion[]>([]);
  let answeredFor = $state(untrack(() => value?.label ?? ''));
  let loading = $state(false);
  let failed = $state(false);
  let highlighted = $state(-1);
  let input = $state<HTMLInputElement | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | null = null;
  let request = 0;
  /** Enter was pressed before the answer came: apply it when it does. */
  let pendingEnter = false;

  const typed = $derived(query.trim());
  /** Rows: the suggestions, then the typed text as a new entry. */
  const rowCount = $derived(suggestions.length + (typed ? 1 : 0));

  $effect(() => {
    if (autofocus) focusTextField(input);
  });
  onDestroy(() => {
    clearTimeout(timer);
    controller?.abort();
  });

  function ask(q: string) {
    controller?.abort();
    const mine = ++request;
    const ctl = (controller = new AbortController());
    loading = true;
    failed = false;
    search(q, { signal: ctl.signal }).then(
      (list) => {
        if (mine !== request) return;
        suggestions = list;
        answeredFor = q;
        highlighted = -1;
        loading = false;
        if (pendingEnter) {
          pendingEnter = false;
          enter();
        }
      },
      () => {
        if (mine !== request) return;
        loading = false;
        failed = true;
        pendingEnter = false;
      },
    );
  }

  function setQuery(text: string) {
    query = text;
    clearTimeout(timer);
    pendingEnter = false;
    highlighted = -1;
    if (query.trim() === '') {
      controller?.abort();
      request++;
      suggestions = [];
      answeredFor = query;
      loading = false;
      failed = false;
      return;
    }
    loading = true;
    const q = query;
    timer = setTimeout(() => ask(q), debounce);
  }

  const oninput = (e: Event) => setQuery((e.currentTarget as HTMLInputElement).value);

  const entry = (s: SearchSuggestion): StepSearchEntry => ({ value: s.value, label: s.label });

  function enter() {
    if (value && query === value.label && highlighted < 0) return onselect(value);
    if (highlighted === suggestions.length && typed) return onselect({ value: typed, label: typed, isNew: true });
    const action = searchEnterAction({ query, highlighted, suggestions, answeredFor, loading });
    if (action.kind === 'wait') pendingEnter = true;
    else if (action.kind === 'use') onselect(entry(suggestions[action.index]));
    else if (action.kind === 'create') onselect({ value: action.text, label: action.text, isNew: true });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (rowCount === 0) return;
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      highlighted = highlighted < 0 ? (dir === 1 ? 0 : rowCount - 1) : (highlighted + dir + rowCount) % rowCount;
      document.getElementById(optId(highlighted))?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      enter();
    } else if (e.key === 'Escape' && query !== '') {
      e.preventDefault();
      e.stopPropagation();
      setQuery('');
    }
  }

  const active = $derived(highlighted >= 0 && highlighted < rowCount ? optId(highlighted) : undefined);
</script>

<div {...rest} class="ca-step-search {className}">
  <input
    bind:this={input}
    type="text"
    role="combobox"
    class="ca-step-search__input"
    autocomplete="off"
    value={query}
    {placeholder}
    aria-label={label}
    aria-labelledby={label ? undefined : labelledby}
    aria-describedby={describedby}
    aria-invalid={invalid ? 'true' : undefined}
    aria-controls={listId}
    aria-expanded={rowCount > 0}
    aria-autocomplete="list"
    aria-activedescendant={active}
    {oninput}
    {onkeydown}
  />
  {#if loading}
    <p class="ca-step-search__status" role="status">{t().stepWizard.searching}</p>
  {:else if failed}
    <p class="ca-step-search__status ca-step-search__status--error" role="alert">{t().stepWizard.searchFailed}</p>
  {/if}
  <div id={listId} role="listbox" class="ca-step-search__list" aria-label={t().stepWizard.searchLabel}>
    {#each suggestions as s, i (s.value)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
      <div
        id={optId(i)}
        role="option"
        class="ca-step-search__option"
        aria-selected={highlighted === i}
        data-highlighted={highlighted === i ? '' : undefined}
        onclick={() => onselect(entry(s))}
        onpointermove={() => { highlighted = i; }}
      >{s.label}</div>
    {/each}
    {#if typed}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
      <div
        id={optId(suggestions.length)}
        role="option"
        class="ca-step-search__option ca-step-search__option--new"
        aria-selected={highlighted === suggestions.length}
        data-highlighted={highlighted === suggestions.length ? '' : undefined}
        onclick={() => onselect({ value: typed, label: typed, isNew: true })}
        onpointermove={() => { highlighted = suggestions.length; }}
      >{t().stepWizard.newEntry(typed)}</div>
    {/if}
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-step-search {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      min-width: 0;
    }
    .ca-step-search__input {
      width: 100%;
      box-sizing: border-box;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      border: var(--ca-field-border-width, var(--ca-border-width)) solid var(--ca-field-border-color);
      background: var(--ca-field-bg);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-h5);
    }
    .ca-step-search__input[aria-invalid="true"] { border-color: var(--ca-semantic-error); }
    .ca-step-search__status {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-step-search__status--error { color: var(--ca-semantic-error); }
    .ca-step-search__list {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1-5);
    }
    .ca-step-search__option {
      display: flex;
      align-items: center;
      min-height: var(--ca-touch-target);
      box-sizing: border-box;
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-raised, var(--ca-field-bg));
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body1);
      overflow-wrap: anywhere;
      cursor: pointer;
    }
    .ca-step-search__option[data-highlighted] {
      background: var(--ca-action-hover);
      border-color: var(--ca-focus-ring);
    }
    .ca-step-search__option--new {
      color: var(--ca-brand-text);
      border-style: dashed;
    }
    @media (forced-colors: active) {
      .ca-step-search__option[data-highlighted] { outline: var(--ca-border-width-strong) solid Highlight; }
    }
}
</style>
