<script lang="ts">
  import './step-list.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack, type Snippet } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { announce } from '../utils/announce.js';
  import StepListForm from './StepListForm.svelte';
  import StepListSummary from './StepListSummary.svelte';
  import { blankItem, changeDraft, fieldsFor, openItem, settleDraft, verifyItem, type StepFieldContext, type StepListFields, type StepListPending } from './step-list-item.js';
  import type { StepListField, StepListHooks, StepListItem } from './step-form.svelte.js';
  const t = useMessages(stepWizard);

  /**
   * StepList: a step that collects items. A form for one item, then a summary with Change / Remove and "+ Add another
   * item". Enter goes to the next empty field and, with the item complete, adds it. The fields can start with a default
   * value and read their own way in the summary. `settle()` adds or saves the open item before the person leaves.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'autofocus' | 'class' | 'aria-labelledby' | 'role'>, StepListHooks {
    /** The fields of one item, or a function of the item being typed. */
    fields: StepListFields;
    /** The control of a `custom` field. */
    fieldInput?: Snippet<[StepListField, StepFieldContext]>;
    /** Under the fields: a price, a hint computed from the item being typed; `set` writes one of its values. */
    draftExtra?: Snippet<[StepListItem, (id: string, value: string) => void]>;
    /** Under each added item. */
    rowExtra?: Snippet<[StepListItem, number]>;
    /** True while `onadd`, `onupdate` or `onremove` runs (bind to lock what is around the list). */
    busy?: boolean;
    /** The items added so far (bindable). */
    items?: StepListItem[];
    onchange?: (items: StepListItem[]) => void;
    /** The item open in the form and not yet added, `null` when there is none (bindable). Pass it back to reopen it. */
    pending?: StepListPending | null;
    labelledby?: string;
    describedby?: string;
    autofocus?: boolean;
    class?: string;
  }

  let {
    fields: defs,
    onadd,
    onupdate,
    onremove,
    fieldInput,
    draftExtra,
    rowExtra,
    busy = $bindable(false),
    items = $bindable([]),
    onchange,
    pending = $bindable(null),
    labelledby,
    describedby,
    autofocus = false,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();

  const blank = () => settleDraft(defs, blankItem(fieldsFor(defs, {})));
  const start = untrack(() => pending);
  let draft = $state<StepListItem>(untrack(() => (start ? { ...start.item } : blank())));
  let editing = $state<number | null>(untrack(() => (start?.index != null && start.index < items.length ? start.index : null)));
  let mode = $state<'form' | 'summary'>(untrack(() => (!start && items.length > 0 ? 'summary' : 'form')));
  const fields = $derived(fieldsFor(defs, draft));
  const open = $derived(mode === 'form' ? openItem(draft, editing, items, fields) : null);
  $effect(() => {
    pending = open;
  });
  let problem = $state<{ id: string; message: string } | null>(null);
  let summary = $state<ReturnType<typeof StepListSummary> | null>(null);
  let root = $state<HTMLElement | null>(null);
  let form = $state<ReturnType<typeof StepListForm> | null>(null);
  const focusField = (id: string | undefined) => form?.focusField(id);

  $effect(() => {
    if (autofocus && mode === 'form') focusField(fields[0]?.id);
  });

  // Items that arrive after mount (loaded from a server) show, unless something is being typed.
  let count = untrack(() => items.length);
  $effect(() => {
    const arrived = count === 0 && items.length > 0;
    count = items.length;
    if (arrived && untrack(() => mode === 'form' && !open && !busy)) mode = 'summary';
  });

  function set(id: string, value: string) {
    draft = changeDraft(defs, draft, id, value);
    problem = null;
  }

  /** Runs the app's hook with the list locked: its result, or `false` when it refused (a rejection shows its message). */
  async function run(hook: () => unknown): Promise<unknown> {
    const held = document.activeElement as HTMLElement | null;
    const inside = root?.contains(held);
    busy = true;
    problem = null;
    let result: unknown = false;
    try {
      result = await hook();
    } catch (e) {
      problem = { id: '', message: e instanceof Error && e.message ? e.message : t().stepWizard.sendFailed };
    }
    busy = false;
    // The locked controls dropped focus: a refusal gives it back.
    if (result === false && inside) void tick().then(() => held?.focus({ preventScroll: true }));
    return result;
  }

  /** Adds or saves the item in the form; `false` when a field is not right or the app refused it. */
  function commit(): boolean | Promise<boolean> {
    if (busy) return false;
    problem = verifyItem(draft, fields, t().stepWizard);
    if (problem) {
      const { id } = problem;
      void tick().then(() => focusField(id));
      return false;
    }
    const item = { ...draft };
    const hook = editing === null ? onadd && (() => onadd(item)) : onupdate && (() => onupdate(item, items[editing!]!));
    if (!hook) return store(item);
    return run(hook).then((result) => {
      if (result === false) return false;
      return store(result && typeof result === 'object' ? (result as StepListItem) : item);
    });
  }

  function store(item: StepListItem): true {
    const next = editing === null ? [...items, item] : items.map((it, i) => (i === editing ? item : it));
    items = next;
    onchange?.(next);
    draft = blank();
    editing = null;
    mode = 'summary';
    // Now, not in the effect: a caller that leaves the step at once unmounts the list first.
    pending = null;
    void tick().then(() => summary?.focus());
    return true;
  }

  /**
   * Call before leaving the list: adds or saves a touched item. `false` when it is incomplete, with the field's
   * message on screen; `true` otherwise, also for an untouched form.
   */
  export function settle(): boolean | Promise<boolean> {
    return !open || commit();
  }

  /** The way out of a half-filled item: back to the list, or to an empty form when there is none. */
  async function discard() {
    draft = blank();
    editing = null;
    problem = null;
    pending = null;
    if (items.length === 0) return focusField(fields[0]?.id);
    mode = 'summary';
    await tick();
    summary?.focus();
  }

  async function startNew() {
    draft = blank();
    editing = null;
    problem = null;
    mode = 'form';
    await tick();
    focusField(fields[0]?.id);
  }

  async function change(i: number) {
    draft = settleDraft(defs, { ...items[i] });
    editing = i;
    problem = null;
    mode = 'form';
    await tick();
    focusField(fields[0]?.id);
  }

  async function remove(i: number) {
    if (busy) return;
    const item = items[i]!;
    if (onremove && (await run(() => onremove(item))) === false) return;
    const next = items.filter((_, k) => k !== i);
    items = next;
    onchange?.(next);
    announce(t().stepWizard.itemRemoved(i + 1));
    if (next.length === 0) await startNew();
  }
</script>

<div {...rest} bind:this={root} class="ca-step-list {className}" aria-labelledby={labelledby} aria-describedby={[describedby, rest['aria-describedby']].filter(Boolean).join(' ') || undefined} role="group">
  {#if mode === 'form'}
    <StepListForm
      bind:this={form}
      {uid}
      {fields}
      {draft}
      {problem}
      {busy}
      saving={editing !== null}
      discardable={!!open || items.length > 0}
      {fieldInput}
      {draftExtra}
      {set}
      commit={() => void commit()}
      {discard}
    />
  {:else}
    <StepListSummary bind:this={summary} {defs} {items} {problem} {busy} {rowExtra} {change} {remove} {startNew} />
  {/if}
</div>
