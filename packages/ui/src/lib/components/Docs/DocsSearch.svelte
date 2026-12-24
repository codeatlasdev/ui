<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { focusTextField } from '../../actions/autofocus.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { docs } from '../../i18n/groups/docs.js';
  import { createIds, createPresence } from '../../primitives/index.js';
  import { modalLayer } from '../Dialog/modal-layer.svelte.js';
  import { CornerDownLeft, FileText, Hash, Search } from '@lucide/svelte';
  import Kbd from '../Kbd/Kbd.svelte';
  import '../Dialog/dialog.css';
  import { searchDocs, type DocsSearchResult } from './search.js';
  import type { DocsSearchEntry } from './types.js';
  const t = useMessages(docs);

  /**
   * DocsSearch: full-text search dialog for docs.
   *
   * Desktop: command-palette style dialog near the top. Phones: full-height sheet with the
   * input pinned at the top (16px, no iOS zoom), 48px result rows and safe-area padding.
   *
   * `index` is either the entries or a loader called once on first open (fetch a static
   * search.json). `onselect` receives the href to navigate to (use SvelteKit's `goto`).
   * Opening via ⌘K / Ctrl+K / "/" is the consumer's job (see DocsShell, which wires it).
   */
  interface Props extends Omit<HTMLDialogAttributes, 'open' | 'onselect' | 'placeholder' | 'class' | 'role' | 'aria-labelledby'> {
    open?: boolean;
    index: DocsSearchEntry[] | (() => Promise<DocsSearchEntry[]>);
    onselect: (href: string) => void;
    placeholder?: string;
    hint?: string;
    class?: string;
  }

  let {
    class: className = '',
    open = $bindable(false),
    index,
    onselect,
    placeholder,
    hint,
    ...rest
  }: Props = $props();

  let entries = $state<DocsSearchEntry[] | null>(null);
  let failed = $state(false);
  let query = $state('');
  let selected = $state(0);
  let input = $state<HTMLInputElement | null>(null);

  // `index` as an array is tracked (a new array refreshes the entries). The lazy loader path reads
  // `entries` untracked: when it resolves while the dialog is open it must not re-run this effect and
  // wipe the query and selection the user already typed (#76).
  $effect(() => {
    if (!open) return;
    if (Array.isArray(index)) {
      entries = index;
    } else if (!untrack(() => entries)) {
      failed = false;
      index()
        .then((data) => (entries = data))
        .catch(() => (failed = true));
    }
  });

  // Reset query and selection when the dialog closes so the next open starts clean (#97).
  // The onOpen callback in modalLayer focuses the field synchronously, so
  // open → clean-state → focus is one deterministic step with no async gap to race.
  $effect(() => {
    if (!open) {
      query = '';
      selected = 0;
    }
  });

  const results = $derived(entries ? searchDocs(entries, query) : []);

  function go(r: DocsSearchResult | undefined) {
    if (!r) return;
    open = false;
    const to = linkUrl(r.href, 'DocsSearch');
    if (to) onselect(to);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      // Empty list: stay on 0, never -1 (the next results render would have nothing selected).
      selected = Math.max(0, Math.min(selected + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selected = Math.max(selected - 1, 0);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[selected]);
    }
  }
  const uid = $props.id();
  const ids = createIds(uid);
  const presence = createPresence(() => open);
  // Keep the highlighted row in view while arrowing through a long list.
  $effect(() => {
    document.getElementById(`ca-docs-search-opt-${selected}`)?.scrollIntoView({ block: 'nearest' });
  });
</script>

{#if presence.present}
  <!-- An explicit role keeps `[role="dialog"]` selectors (and every engine) seeing the dialog. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <dialog {...rest}
    class="ca-overlay ca-docs-search__overlay ca-docs-search {className}"
    role="dialog"
    aria-labelledby={ids.part('title')}
    data-state={open ? 'open' : 'closed'}
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss: () => (open = false), initial: false, closing: !open, onOpen: () => focusTextField(input) }))}
  >
      <h2 id={ids.part('title')} class="ca-sr-only">{t().docs.search.label}</h2>
      <div class="ca-docs-search__bar">
        <Search size={18} aria-hidden="true" />
        <input
          bind:this={input}
          bind:value={query}
          oninput={() => (selected = 0)}
          {onkeydown}
          class="ca-docs-search__input"
          type="search"
          enterkeyhint="go"
          placeholder={placeholder ?? t().docs.search.placeholder}
          role="combobox"
          aria-label={t().docs.search.short}
          aria-expanded={results.length > 0}
          aria-controls="ca-docs-search-results"
          aria-activedescendant={results.length ? `ca-docs-search-opt-${selected}` : undefined}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
        />
        <button type="button" class="ca-docs-search__cancel" onclick={() => (open = false)}>{t().docs.search.close}</button>
        <span class="ca-docs-search__esc"><Kbd>Esc</Kbd></span>
      </div>

      <div class="ca-docs-search__body">
        {#if query.trim() && entries}
          {#if results.length}
            <ul id="ca-docs-search-results" class="ca-docs-search__results" role="listbox" aria-label={t().docs.search.results}>
              {#each results as r, i (r.href)}
                <!-- The combobox input drives the list (aria-activedescendant). The option is a real link,
                     so middle-click / Ctrl-click / copy link work; plain clicks route through `onselect`.
                     Hover follows the pointer on `mousemove`, not `mouseenter`: a row that merely appears or
                     slides under a stationary pointer (results render, dialog animates in) fires mouseenter
                     and would steal the keyboard selection. -->
                <li role="none">
                  <a
                    href={linkUrl(r.href, 'DocsSearch')}
                    role="option"
                    tabindex="-1"
                    id="ca-docs-search-opt-{i}"
                    aria-selected={i === selected}
                    class={['ca-docs-search__result', { 'ca-docs-search__result--on': i === selected }]}
                    data-highlighted={i === selected ? '' : undefined}
                    onmousemove={() => (selected = i)}
                    onclick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      go(r);
                    }}
                  >
                    <span class="ca-docs-search__icon">
                      {#if r.kind === 'page'}<FileText size={16} />{:else}<Hash size={16} />{/if}
                    </span>
                    <span class="ca-docs-search__text">
                      <span class="ca-docs-search__title">{r.title}</span>
                      <span class="ca-docs-search__context">{r.context}</span>
                    </span>
                    {#if i === selected}<span class="ca-docs-search__enter"><CornerDownLeft size={14} /></span>{/if}
                  </a>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="ca-docs-search__empty" role="status">{t().docs.search.empty(query)}</p>
          {/if}
        {:else if failed}
          <p class="ca-docs-search__empty" role="status">{t().docs.search.failed}</p>
        {:else if query.trim()}
          <p class="ca-docs-search__empty" role="status">{t().docs.search.loading}</p>
        {:else}
          <p class="ca-docs-search__empty">{hint ?? t().docs.search.hint}</p>
        {/if}
      </div>
  </dialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Phones: full-height sheet, input pinned on top. */
    :global(dialog.ca-docs-search) {
      inset: 0;
      width: 100%;
      height: 100%;
      flex-direction: column;
      /* The `sheet` role (#1299): without it the dialog showed the UA Canvas, not the theme. */
      background: var(--ca-sheet-bg);
    }

    :global(dialog.ca-docs-search[open]) {
      display: flex;
    }

    :global(.ca-docs-search[data-state='open']) {
      animation: ca-docs-search-in var(--ca-enter-fast) var(--ca-ease-decelerate) both;
    }

    :global(.ca-docs-search[data-state='closed']) {
      animation: ca-docs-search-out var(--ca-enter-fast) var(--ca-ease-standard) both;
    }

    .ca-docs-search__bar {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2-5);
      flex-shrink: 0;
      padding: calc(var(--ca-space-2) + var(--ca-safe-top)) max(var(--ca-space-3), var(--ca-safe-right)) var(--ca-space-2)
        max(var(--ca-space-4), var(--ca-safe-left));
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
      color: var(--ca-text-hint);
    }

    .ca-docs-search__input {
      flex: 1;
      min-width: 0;
      height: var(--ca-touch-target);
      border: none;
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      /* 16px floor: iOS Safari zooms into focused fields below it. */
      --ca-zoom-floor: 16px;
      font-size: max(var(--ca-zoom-floor), var(--ca-input-font-size));
      outline: none;
      appearance: none;
      -webkit-appearance: none;
    }

    .ca-docs-search__input::placeholder { color: var(--ca-text-hint); }
    .ca-docs-search__input::-webkit-search-cancel-button { display: none; }

    :global(.ca-docs-search__cancel) {
      flex-shrink: 0;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-2);
      border: none;
      background: none;
      color: var(--ca-brand-text);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      cursor: pointer;
      border-radius: var(--ca-radius-sm);
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    }

    .ca-docs-search__esc { display: none; }

    .ca-docs-search__body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: var(--ca-space-2) max(var(--ca-space-2), var(--ca-safe-right)) calc(var(--ca-space-2) + var(--ca-safe-bottom))
        max(var(--ca-space-2), var(--ca-safe-left));
    }

    .ca-docs-search__results {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-0-5);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .ca-docs-search__result {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      min-height: var(--ca-space-12);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      color: var(--ca-text-primary);
      text-decoration: none;
      cursor: pointer;
    }

    .ca-docs-search__result--on {
      background: color-mix(in oklab, var(--ca-brand-main) 12%, transparent);
    }

    .ca-docs-search__icon { display: flex; color: var(--ca-text-hint); }
    .ca-docs-search__result--on .ca-docs-search__icon,
    .ca-docs-search__enter { color: var(--ca-brand-text); }
    .ca-docs-search__enter { display: none; }

    .ca-docs-search__text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }

    .ca-docs-search__title {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      overflow-wrap: anywhere;
    }

    .ca-docs-search__context {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }

    .ca-docs-search__empty {
      margin: 0;
      padding: var(--ca-space-8) var(--ca-space-4);
      text-align: center;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
    }

    /* Desktop: palette-style dialog. */
    @media (min-width: 900px) {
      :global(dialog.ca-docs-search) {
        inset: auto;
        top: 14vh;
        left: 50%;
        height: auto;
        width: min(40rem, calc(100vw - var(--ca-space-8)));
        max-height: min(calc(var(--ca-vh) * 0.7), 32rem);
        border: var(--ca-border-width) solid var(--ca-outline-subtle);
        border-radius: var(--ca-radius-xl);
        box-shadow: var(--ca-shadow-xl);
        overflow: hidden;
        transform: translateX(-50%);
      }

      :global(.ca-docs-search[data-state='open']) {
        animation-name: ca-docs-search-pop-in;
      }

      :global(.ca-docs-search[data-state='closed']) {
        animation-name: ca-docs-search-pop-out;
      }

      .ca-docs-search__bar { padding: var(--ca-space-1-5) var(--ca-space-3) var(--ca-space-1-5) var(--ca-space-4); }
      :global(.ca-docs-search__cancel) { display: none; }
      .ca-docs-search__esc { display: block; }
      .ca-docs-search__result { min-height: var(--ca-touch-target); }
      .ca-docs-search__enter { display: flex; }
      .ca-docs-search__body { padding-bottom: var(--ca-space-2); }
    }

    @keyframes ca-docs-search-in {
      from { opacity: 0; transform: translateY(var(--ca-space-2)); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes ca-docs-search-out {
      from { opacity: 1; }
      to { opacity: 0; }
    }
    @keyframes ca-docs-search-pop-in {
      from { opacity: 0; transform: translateX(-50%) translateY(calc(var(--ca-space-2) * -1)) scale(0.98); }
      to { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
    }
    @keyframes ca-docs-search-pop-out {
      from { opacity: 1; transform: translateX(-50%); }
      to { opacity: 0; transform: translateX(-50%); }
    }

    @media (prefers-reduced-motion: reduce) {
      :global(.ca-docs-search[data-state='open']),
      :global(.ca-docs-search[data-state='closed']) { animation: none; }
    }
}
</style>
