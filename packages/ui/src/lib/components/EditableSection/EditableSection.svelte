<script lang="ts" module>
  import type { Snippet } from 'svelte';

  export interface EditableSectionField {
    /** Key in `values` (and in the patch). */
    key: string;
    /** Label of the read-only `<dt>`. */
    label: string;
    /** Text for the read view. Default: the value as a string; arrays join with a comma. */
    format?: (value: unknown) => string;
  }

  const blank = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
  const same = (a: unknown, b: unknown) => Object.is(a, b) || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
  const show = (v: unknown) => (Array.isArray(v) ? v.join(', ') : String(v));
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack } from 'svelte';
  import { FORM_FIELD } from '../../primitives/selectors.js';
  import { editableSection } from '../../i18n/groups/editableSection.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { announce } from '../../utils/announce.js';
  import Button from '../Button/Button.svelte';

  type Values = Record<string, unknown>;

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'class' | 'aria-labelledby'> {
    /** Title of the section: its heading and the name of the Edit button. */
    title: string;
    /** The saved data. The draft is copied from it when editing starts and never follows it afterwards. */
    values: Values;
    /** The fields of the default read view (a `<dl>` of the filled ones). Not needed with `read`. */
    fields?: EditableSectionField[];
    /** Replaces the default read view. Set `empty` when nothing is filled in. */
    read?: Snippet;
    /** With a custom `read`: nothing is filled in (shows "Nothing filled in yet" and Fill in). */
    empty?: boolean;
    /** The fields, bound to `draft` (`bind:value={draft.name}`). Receives the draft, created on entering and dropped on leaving. */
    edit: Snippet<[{ draft: Values }]>;
    /**
     * Save the fields that changed (`patch`, only those keys). Resolve `true` to go back to reading; `false`
     * or a throw keeps the draft and says so.
     */
    onsave: (patch: Values) => Promise<boolean | void> | boolean | void;
    /** Bindable. Editing and different from `values`. */
    dirty?: boolean;
    /** Bindable. The section is a form. */
    editing?: boolean;
    /** Heading level of the title. */
    level?: 2 | 3 | 4 | 5 | 6;
    class?: string;
  }

  let {
    title,
    values,
    fields = [],
    read,
    empty,
    edit,
    onsave,
    dirty = $bindable(false),
    editing = $bindable(false),
    level = 3,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(editableSection);
  const uid = $props.id();
  let root = $state<HTMLElement>();
  let form = $state<HTMLElement>();
  let editSlot = $state<HTMLElement>();
  let draft = $state<Values>({});
  let saving = $state(false);
  let failed = $state(false);

  const filled = $derived(fields.filter((f) => !blank(values[f.key])));
  const nothing = $derived(read ? !!empty : filled.length === 0);
  const patch = $derived.by(() => {
    const out: Values = {};
    for (const k of Object.keys(draft)) if (!same($state.snapshot(draft[k]), values[k])) out[k] = $state.snapshot(draft[k]);
    return out;
  });
  const changed = $derived(editing && Object.keys(patch).length > 0);

  $effect(() => {
    dirty = changed;
  });

  /** Focus the first field of the form (to give the focus back after "Keep editing"). */
  export function focus() {
    form?.querySelector<HTMLElement>(FORM_FIELD)?.focus();
  }

  async function start() {
    draft = untrack(() => structuredClone($state.snapshot(values)));
    failed = false;
    editing = true;
    await tick();
    focus();
  }

  async function leave() {
    editing = false;
    failed = false;
    draft = {};
    await tick();
    editSlot?.querySelector('button')?.focus();
  }

  async function save() {
    if (saving || !changed) return;
    saving = true;
    failed = false;
    let ok = false;
    try {
      ok = (await onsave($state.snapshot(patch))) !== false;
    } catch {
      ok = false;
    }
    saving = false;
    if (!ok) {
      failed = true;
      return;
    }
    await leave();
    announce(t().editableSection.saved);
  }

  function cancel() {
    if (saving) return;
    void leave();
  }

  // On the window with a focus guard: no key handler on a non-interactive container, and a field's own
  // Esc (a listbox that closes) goes first because it calls preventDefault.
  $effect(() => {
    if (!editing) return;
    const onkey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !root?.contains(document.activeElement)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener('keydown', onkey);
    return () => window.removeEventListener('keydown', onkey);
  });
</script>

<section {...rest}
  bind:this={root}
  class="ca-editable-section {className}"
  data-editing={editing ? '' : undefined}
  aria-labelledby="{uid}-title"
>
  <header class="ca-editable-section__header">
    <svelte:element this={`h${level}`} class="ca-editable-section__title" id="{uid}-title">{title}</svelte:element>
    {#if editing}
      <span class="ca-editable-section__mode">{t().editableSection.editing}</span>
    {:else}
      <span class="ca-editable-section__edit" bind:this={editSlot}>
        <Button
          variant="ghost"
          size="sm"
          aria-label={nothing ? t().editableSection.fillInNamed(title) : t().editableSection.editNamed(title)}
          onclick={start}
        >
          {nothing ? t().editableSection.fillIn : t().editableSection.edit}
        </Button>
      </span>
    {/if}
  </header>

  {#if editing}
    <form
      bind:this={form}
      class="ca-editable-section__form"
      onsubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div class="ca-editable-section__fields">{@render edit({ draft })}</div>
      {#if failed}<p class="ca-editable-section__error" role="alert">{t().editableSection.failed}</p>{/if}
      <div class="ca-editable-section__actions">
        <Button type="submit" size="sm" disabled={!changed} loading={saving}>{t().editableSection.save}</Button>
        <Button variant="ghost" size="sm" disabled={saving} onclick={cancel}>{t().editableSection.cancel}</Button>
      </div>
    </form>
  {:else if nothing}
    <p class="ca-editable-section__empty">{t().editableSection.nothingFilled}</p>
  {:else if read}
    {@render read()}
  {:else}
    <dl class="ca-editable-section__read">
      {#each filled as f (f.key)}
        <div class="ca-editable-section__item">
          <dt>{f.label}</dt>
          <dd>{(f.format ?? show)(values[f.key])}</dd>
        </div>
      {/each}
    </dl>
  {/if}
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-editable-section {
    min-width: 0;
    padding: var(--ca-space-3) var(--ca-space-4);
    border-radius: var(--ca-radius-md);
  }
  /* Two signals for the mode (NN/g): a different fill and the word Editing. */
  .ca-editable-section[data-editing] {
    background: var(--ca-surface-sunken, var(--ca-action-hover));
    box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle);
  }
  .ca-editable-section__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-2);
    min-height: var(--ca-space-8);
  }
  .ca-editable-section__title { margin: 0; font-size: var(--ca-font-size-body1); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .ca-editable-section__mode { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .ca-editable-section__read {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--ca-editable-section-read-column-min, 12rem)), 1fr));
    gap: var(--ca-space-3) var(--ca-space-4);
    margin: var(--ca-space-2) 0 0;
  }
  .ca-editable-section__item { min-width: 0; }
  .ca-editable-section__item dt { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .ca-editable-section__item dd { margin: 0; overflow-wrap: anywhere; font-size: var(--ca-font-size-body2); color: var(--ca-text-primary); }
  .ca-editable-section__empty { margin: var(--ca-space-2) 0 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .ca-editable-section__form { display: grid; gap: var(--ca-space-3); margin-top: var(--ca-space-2); }
  .ca-editable-section__fields { display: grid; gap: var(--ca-space-3); grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--ca-editable-section-fields-column-min, 14rem)), 1fr)); }
  .ca-editable-section__error { margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-semantic-error); }
  .ca-editable-section__actions { display: flex; gap: var(--ca-space-2); justify-content: flex-end; }
}
</style>
