<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { useLocale } from '../../i18n/state.svelte.js';
  import { tableMessages } from './table-messages.js';
  import { parseValue, writeValue, type CellValue } from './spreadsheet-model.js';

  interface Props {
    /** Column label, for the accessible names. */
    label: string;
    type: 'text' | 'number';
    /** The cell's text now. */
    value: string;
    /** Saves the typed value; a returned string is an error message and keeps the field open. */
    onsave: (value: CellValue) => void | string | Promise<void | string>;
    /** The cell's own content, shown on the button. */
    children: Snippet;
  }

  let { label, type, value, onsave, children }: Props = $props();
  const uid = $props.id();
  const locale = useLocale();
  const tm = $derived(tableMessages(locale()));

  let editing = $state(false);
  let draft = $state('');
  let error = $state('');
  let busy = $state(false);
  let button = $state<HTMLButtonElement | null>(null);
  // The text the edit opened with: leaving it as it was saves nothing.
  let opened = '';
  // Set when Escape or a save ends the edit, so the blur the unmount causes does not save again.
  let done = false;

  function start() {
    const stored = type === 'number' && value !== '' ? Number(value) : value;
    draft = opened = writeValue(Number.isNaN(stored) ? value : stored, locale());
    error = '';
    done = false;
    editing = true;
  }

  async function close(refocus: boolean) {
    done = true;
    editing = false;
    if (refocus) {
      await tick();
      button?.focus();
    }
  }

  async function save(refocus: boolean) {
    if (busy || done) return;
    const parsed = parseValue(draft, type, locale());
    if (!parsed.ok) {
      error = tm.numberRequired;
      return;
    }
    if (draft === opened) return close(refocus);
    busy = true;
    try {
      const problem = await onsave(parsed.value);
      if (problem) error = problem;
      else await close(refocus);
    } catch {
      error = tm.saveFailed;
    } finally {
      busy = false;
    }
  }

  function keydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      void save(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      void close(true);
    }
  }

  const focusInput = (node: HTMLInputElement) => {
    node.focus();
    node.select();
  };
</script>

{#if editing}
  <span class="ca-datatable__edit-box">
    <input
      class="ca-datatable__edit-input"
      type="text"
      inputmode={type === 'number' ? 'decimal' : undefined}
      aria-label={label}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error ? `${uid}-err` : undefined}
      aria-busy={busy ? 'true' : undefined}
      readonly={busy}
      bind:value={draft}
      onkeydown={keydown}
      onblur={() => save(false)}
      {@attach focusInput}
    />
    {#if error}<span class="ca-datatable__edit-error" role="alert" id="{uid}-err">{error}</span>{/if}
  </span>
{:else}
  <button type="button" class="ca-datatable__edit" aria-label={tm.editCell(label, value)} bind:this={button} onclick={start}>
    {@render children()}
  </button>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable__edit {
      display: block;
      width: 100%;
      min-height: var(--ca-control-height-sm);
      margin: 0;
      padding: 0 var(--ca-space-1);
      border: 0;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: text;
    }
    .ca-datatable__edit:hover { background: var(--ca-action-hover); }
    .ca-datatable__edit-box { display: flex; flex-direction: column; gap: var(--ca-space-0-5); min-width: 0; }
    .ca-datatable__edit-input {
      width: 100%;
      min-height: var(--ca-control-height-sm);
      padding: 0 var(--ca-space-1);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      font: inherit;
    }
    .ca-datatable__edit-input[aria-invalid='true'] { border-color: var(--ca-semantic-error); }
    .ca-datatable__edit-error { color: var(--ca-semantic-error); font-size: var(--ca-font-size-caption); white-space: normal; }
}
</style>
