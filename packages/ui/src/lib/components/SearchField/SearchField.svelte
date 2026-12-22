<script lang="ts">
  import './search-field.css';
  import type { ComponentProps } from 'svelte';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { Search, X } from '@lucide/svelte';
  import TextField from '../TextField/TextField.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import { announce } from '../../utils/announce.js';
  import { formatShortcut, isApplePlatform } from '../../utils/shortcut.js';
  import { hotkeys } from '../../stores/hotkeys.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { common } from '../../i18n/groups/common.js';
  import { searchField } from '../../i18n/groups/searchField.js';
  import { shortcut as shortcutGroup } from '../../i18n/groups/shortcut.js';
  const t = useMessages(searchField, common, shortcutGroup);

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
    /**
     * A round search button that opens into the box (a header tool). The box closes back to the button when it loses
     * focus empty, or on Escape once empty; while it holds a query it stays open.
     */
    expandable?: boolean;
    /**
     * Keys that put the focus in the box (and open it when `expandable`): `/`, `mod+k`, or several in an array.
     * Registered with `hotkeys`: a plain key never fires while the person types in a field, none fires under a modal,
     * and `ShortcutsDialog` lists them. `mod+k` here wins over a `CommandPalette` of the page.
     */
    shortcut?:  string | string[];
  }

  let {
    label,
    showLabel = false,
    value     = $bindable(''),
    debounce  = 250,
    onsearch,
    count,
    expandable = false,
    shortcut,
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

  // `expandable`: the button until opened; a box with a query stays open.
  let opened = $state(false);
  let root = $state<HTMLElement | null>(null);
  const open = $derived(!expandable || opened || !!value);
  async function focusBox() {
    opened = true;
    await tick();
    ref?.focus();
  }
  async function close() {
    opened = false;
    await tick();
    root?.querySelector<HTMLElement>('.ca-search__open')?.focus();
  }

  const shortcuts = $derived(shortcut ? [shortcut].flat() : []);
  $effect(() => {
    const off = shortcuts.map((keys) =>
      // A combination is not typing, so it answers from a field too.
      hotkeys.register({ keys, handler: focusBox, description: label ?? t().common.search, allowInInput: /\b(mod|cmd|command|meta|ctrl|control)\b/i.test(keys) })
    );
    return () => off.forEach((stop) => stop());
  });
  // After mount: the server cannot know the platform, and a guess would change the attribute during hydration.
  let apple = $state(false);
  onMount(() => (apple = isApplePlatform()));
  const keyshortcuts = $derived(shortcuts.map((keys) => formatShortcut(keys, apple, t().shortcut).aria).filter(Boolean).join(' ') || undefined);

  function keydown(e: KeyboardEvent) {
    (onkeydown as ((e: KeyboardEvent) => void) | undefined)?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Enter') run(value);
    else if (e.key === 'Escape' && (value || expandable)) {
      // Esc empties the box first; then an expandable box closes. Only a plain empty box lets the key through.
      e.preventDefault();
      e.stopPropagation();
      if (value) clear();
      else close();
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

<div role="search" class={['ca-search', className, { 'ca-search--expandable': expandable }]} bind:this={root}>
  {#if !open}
    <IconButton class="ca-search__open" variant="ghost" shape="round" size={rest.size === 'sm' ? 'sm' : 'md'} aria-label={label ?? t().common.search} aria-keyshortcuts={keyshortcuts} disabled={rest.disabled} onclick={focusBox}>
      <Search size={16} />
    </IconButton>
  {:else}
  <TextField
    {...rest}
    aria-keyshortcuts={keyshortcuts}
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
    onfocusout={expandable ? () => !value && (opened = false) : undefined}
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
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The clear button replaces the browser's own, which differs per engine and has no name. The rest is search-field.css. */
    .ca-search :global(.ca-tf__input::-webkit-search-cancel-button),
    .ca-search :global(.ca-tf__input::-webkit-search-decoration) {
      -webkit-appearance: none;
      appearance: none;
    }
}
</style>
