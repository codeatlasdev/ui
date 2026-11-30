<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { onDestroy, untrack } from 'svelte';
  import { Search, X } from '@lucide/svelte';
  import TextField from '../TextField/TextField.svelte';
  import { announce } from '../../utils/announce.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { common } from '../../i18n/groups/common.js';
  import { searchField } from '../../i18n/groups/searchField.js';
  const t = useMessages(searchField, common);

  /**
   * Other attributes (`name`, `autocomplete`, `disabled`, `data-testid`, `onfocus`) go to `TextField`, so
   * the input and its frame behave like every other field.
   */
  interface Props
    extends Omit<ComponentProps<typeof TextField>, 'value' | 'type' | 'label' | 'hideLabel' | 'leading' | 'trailing' | 'revealable' | 'oninput' | 'onchange' | 'error' | 'required' | 'optional' | 'counter' | 'prefix' | 'suffix' | 'below'> {
    /** Name of the box, kept for assistive tech only (a search sits in a toolbar). Default: "Search". */
    label?:     string;
    /** Show `label` instead of hiding it. */
    showLabel?: boolean;
    value?:     string;
    /** Milliseconds after the last keystroke before `onsearch` runs. `0` searches on every keystroke. Default 250. */
    debounce?:  number;
    /** The query to run: after the debounce, on Enter, and `""` when the box is cleared. Never twice in a row with the same text. */
    onsearch?:  (query: string) => void;
    /** Results of the last search: announced once, as "3 results" or "No results". Leave it out to say nothing. */
    count?:     number;
  }

  let {
    label,
    showLabel = false,
    value     = $bindable(''),
    debounce  = 250,
    onsearch,
    count,
    ref       = $bindable(null),
    placeholder,
    class: className = '',
    onkeydown,
    ...rest
  }: Props = $props();

  let timer: ReturnType<typeof setTimeout> | undefined;
  // The query `onsearch` last ran with (the opening value counts as run: nothing to search yet).
  let searched = $state(untrack(() => value));

  function run(query: string) {
    clearTimeout(timer);
    if (query === searched) return;
    searched = query;
    onsearch?.(query);
  }

  function onInput(next: string) {
    clearTimeout(timer);
    if (debounce <= 0) return run(next);
    timer = setTimeout(() => run(next), debounce);
  }

  function clear() {
    value = '';
    run('');
    ref?.focus();
  }

  function keydown(e: KeyboardEvent) {
    (onkeydown as ((e: KeyboardEvent) => void) | undefined)?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Enter') run(value);
    else if (e.key === 'Escape' && value) {
      // Esc empties the box first; only an empty box lets the key reach a dialog or page behind it.
      e.preventDefault();
      e.stopPropagation();
      clear();
    }
  }

  // One announcement per distinct result: a count for the query that ran, never for an empty box.
  let spoken = '';
  $effect(() => {
    const text = count === undefined || !searched ? '' : t().searchField.results(count);
    if (text === spoken) return;
    spoken = text;
    if (text) announce(text);
  });

  onDestroy(() => clearTimeout(timer));
</script>

<div role="search" class="ca-search {className}">
  <TextField
    {...rest}
    type="search"
    label={label ?? t().common.search}
    hideLabel={!showLabel}
    placeholder={placeholder ?? t().common.search}
    enterkeyhint="search"
    autocomplete="off"
    bind:value
    bind:ref
    oninput={onInput}
    onkeydown={keydown}
  >
    {#snippet leading()}<Search size={rest.size === 'sm' ? 13 : 16} />{/snippet}
    {#snippet trailing()}
      {#if value}
        <button type="button" class="ca-search__clear" aria-label={t().searchField.clear} disabled={rest.disabled} onclick={clear}>
          <X size={rest.size === 'sm' ? 14 : 16} aria-hidden="true" />
        </button>
      {/if}
    {/snippet}
  </TextField>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-search { min-width: 0; }

    /* The clear button replaces the browser's own, which differs per engine and has no name. */
    .ca-search :global(.ca-tf__input::-webkit-search-cancel-button),
    .ca-search :global(.ca-tf__input::-webkit-search-decoration) {
      -webkit-appearance: none;
      appearance: none;
    }

    .ca-search__clear {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-space-7);
      height: var(--ca-space-7);
      margin-inline-end: calc(var(--ca-space-1) * -1);
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-hint);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    }
    .ca-search__clear:hover { color: var(--ca-text-primary); }
    .ca-search__clear:disabled { color: var(--ca-text-disabled); }

    /* A 44px hit area under a coarse pointer without growing the control (the shared rule in base.css lists only core controls). */
    @media (pointer: coarse) {
      .ca-search__clear { position: relative; }
      .ca-search__clear::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
        translate: -50% -50%;
      }
    }
}
</style>
