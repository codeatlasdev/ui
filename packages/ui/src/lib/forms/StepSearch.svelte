<script lang="ts">
  import '../components/field-ring.css';
  import './step-control.css';
  import './step-option.css';
  import './step-search.css';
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
   * StepSearch: a search that never guesses. The text typed is always offered as a new entry; Enter uses a suggestion
   * only when highlighted or typed exactly (accent, case and spaces ignored; a document by its digits). While a request
   * is pending Enter waits, and an answer to an older text is never used.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onselect' | 'placeholder' | 'autofocus' | 'class'> {
    /** The results for a text. Receives an abort signal: a replaced query is aborted. */
    search: (query: string, context: { signal: AbortSignal }) => Promise<SearchSuggestion[]>;
    /** The usual answers, offered while nothing is typed. None is preselected. */
    suggestions?: SearchSuggestion[];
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
    suggestions: offered = [],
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
  let found = $state<SearchSuggestion[]>([]);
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
  const shown = $derived(typed ? found : offered);
  /** Rows: what is shown, then the typed text as a new entry. */
  const rowCount = $derived(shown.length + (typed ? 1 : 0));

  $effect(() => void (autofocus && focusTextField(input)));
  onDestroy(() => (clearTimeout(timer), controller?.abort()));

  function ask(q: string) {
    controller?.abort();
    const mine = ++request;
    const ctl = (controller = new AbortController());
    loading = true;
    failed = false;
    search(q, { signal: ctl.signal }).then(
      (list) => {
        if (mine !== request) return;
        found = list;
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
      found = [];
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
    if (!typed && highlighted >= 0) return onselect(entry(shown[highlighted]));
    if (highlighted === shown.length && typed) return onselect({ value: typed, label: typed, isNew: true });
    const action = searchEnterAction({ query, highlighted, suggestions: found, answeredFor, loading });
    if (action.kind === 'wait') pendingEnter = true;
    else if (action.kind === 'use') onselect(entry(found[action.index]));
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
    class="ca-step-search__input ca-x-step-control" data-ca-field-ring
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
    {#each shown as s, i (s.value)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
      <div
        id={optId(i)}
        role="option"
        class="ca-step-search__option ca-x-step-option"
        aria-selected={highlighted === i}
        data-highlighted={highlighted === i ? '' : undefined}
        onclick={() => onselect(entry(s))}
        onpointermove={() => { highlighted = i; }}
      >{s.label}
        {#if s.sublabel}<span class="ca-step-search__sublabel">{s.sublabel}</span>{/if}
      </div>
    {/each}
    {#if typed}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
      <div
        id={optId(shown.length)}
        role="option"
        class="ca-step-search__option ca-step-search__option--new ca-x-step-option"
        aria-selected={highlighted === shown.length}
        data-highlighted={highlighted === shown.length ? '' : undefined}
        onclick={() => onselect({ value: typed, label: typed, isNew: true })}
        onpointermove={() => { highlighted = shown.length; }}
      >{t().stepWizard.newEntry(typed)}</div>
    {/if}
  </div>
</div>
